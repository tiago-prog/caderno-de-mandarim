package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
)

// legacyData espelha apenas os campos que nos interessam do data.json antigo.
type legacyData struct {
	Words                 []json.RawMessage `json:"words"`
	Texts                 []json.RawMessage `json:"texts"`
	Pending               []json.RawMessage `json:"pending"`
	FirstRunDone          bool              `json:"firstRunDone"`
	LastReviewDate        string            `json:"lastReviewDate"`
	StreakCount           int               `json:"streakCount"`
	TotalWordsReviewed    int               `json:"totalWordsReviewed"`
	WordsReviewedToday    int               `json:"wordsReviewedToday"`
	WordsReviewedThisWeek int               `json:"wordsReviewedThisWeek"`
}

// migrateJSON importa o conteúdo de dataPath para o usuário userID dentro de
// uma única transação. Após sucesso, renomeia o arquivo para .migrated.
//
// Retorna:
//   - "ok"               → migração concluída
//   - "already-migrated" → usuário já tem dados no banco
//   - "no-data"          → data.json não existe (usuário novo)
func migrateJSON(db *sql.DB, userID int, dataPath string) (string, error) {
	// 1. idempotência — verificar se o usuário já tem dados
	var count int
	row := db.QueryRow(
		`SELECT COUNT(*) FROM words WHERE user_id = ?
		 UNION ALL
		 SELECT COUNT(*) FROM texts  WHERE user_id = ?
		 UNION ALL
		 SELECT COUNT(*) FROM pending WHERE user_id = ?`,
		userID, userID, userID,
	)
	// A query acima retorna 3 linhas; para idempotência basta checar o total
	rows, err := db.Query(
		`SELECT SUM(c) FROM (
		   SELECT COUNT(*) AS c FROM words   WHERE user_id = ?
		   UNION ALL
		   SELECT COUNT(*) AS c FROM texts   WHERE user_id = ?
		   UNION ALL
		   SELECT COUNT(*) AS c FROM pending WHERE user_id = ?
		 )`,
		userID, userID, userID,
	)
	if err != nil {
		return "", fmt.Errorf("migrateJSON count: %w", err)
	}
	defer rows.Close()
	if rows.Next() {
		_ = rows.Scan(&count)
	}
	_ = rows.Close()
	_ = row // descarta o primeiro QueryRow não usado

	if count > 0 {
		return "already-migrated", nil
	}

	// 2. verificar se data.json existe
	raw, err := os.ReadFile(dataPath)
	if err != nil {
		if os.IsNotExist(err) {
			return "no-data", nil
		}
		return "", fmt.Errorf("migrateJSON read file: %w", err)
	}

	var legacy legacyData
	if err := json.Unmarshal(raw, &legacy); err != nil {
		return "", fmt.Errorf("migrateJSON unmarshal: %w", err)
	}

	// 3. importar tudo numa única transação
	tx, err := db.Begin()
	if err != nil {
		return "", fmt.Errorf("migrateJSON begin tx: %w", err)
	}
	defer func() {
		if err != nil {
			_ = tx.Rollback()
		}
	}()

	type collection struct {
		table string
		items []json.RawMessage
	}
	collections := []collection{
		{"words", legacy.Words},
		{"texts", legacy.Texts},
		{"pending", legacy.Pending},
	}

	for _, c := range collections {
		for _, item := range c.items {
			id, idErr := extractID(item)
			if idErr != nil || id == "" {
				continue // item sem id válido — pula silenciosamente
			}
			if _, err = tx.Exec(
				"INSERT OR IGNORE INTO "+c.table+" (id, user_id, data) VALUES (?, ?, ?)",
				id, userID, string(item),
			); err != nil {
				return "", fmt.Errorf("migrateJSON insert %s %s: %w", c.table, id, err)
			}
		}
	}

	// 4. importar stats do usuário
	if _, err = tx.Exec(`
		UPDATE users SET
		  first_run_done    = ?,
		  last_review_date  = ?,
		  streak_count      = ?,
		  total_reviews     = ?,
		  reviews_today     = ?,
		  reviews_this_week = ?
		WHERE id = ?`,
		boolToInt(legacy.FirstRunDone),
		legacy.LastReviewDate,
		legacy.StreakCount,
		legacy.TotalWordsReviewed,
		legacy.WordsReviewedToday,
		legacy.WordsReviewedThisWeek,
		userID,
	); err != nil {
		return "", fmt.Errorf("migrateJSON update stats: %w", err)
	}

	if err = tx.Commit(); err != nil {
		return "", fmt.Errorf("migrateJSON commit: %w", err)
	}

	// Semeia textos HSK padrão se o usuário não trouxe textos do legado (idempotente)
	if seedErr := (&SQLStore{db: db}).SeedDefaultTexts(userID); seedErr != nil {
		log.Printf("migrateJSON SeedDefaultTexts uid=%d: %v", userID, seedErr)
	}

	// 5. renomear data.json → data.json.migrated (só após commit bem-sucedido)
	_ = os.Rename(dataPath, dataPath+".migrated")

	return "ok", nil
}

// POST /api/migrate
// Requer autenticação via cookie. Idempotente.
func migrateHandler(ss *SQLStore, dataPath string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			writeErr(w, 405, "método não permitido")
			return
		}

		userID, ok := currentUserID(r)
		if !ok {
			writeErr(w, 401, "não autenticado")
			return
		}

		status, err := migrateJSON(ss.db, userID, dataPath)
		if err != nil {
			writeErr(w, 500, "falha na migração: "+err.Error())
			return
		}

		writeJSON(w, 200, map[string]string{"status": status})
	}
}
