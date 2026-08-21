package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"time"

	_ "modernc.org/sqlite"
)

// InitDB abre (ou cria) o banco SQLite no caminho indicado, ativa foreign keys
// e WAL, e garante que todas as tabelas existam.
func InitDB(path string) (*sql.DB, error) {
	db, err := sql.Open("sqlite", path+"?_foreign_keys=on&_journal_mode=WAL&_busy_timeout=5000")
	if err != nil {
		return nil, fmt.Errorf("InitDB open: %w", err)
	}

	if err := db.Ping(); err != nil {
		return nil, fmt.Errorf("InitDB ping: %w", err)
	}

	if err := migrate(db); err != nil {
		return nil, fmt.Errorf("InitDB migrate: %w", err)
	}

	return db, nil
}

func migrate(db *sql.DB) error {
	_, err := db.Exec(`
CREATE TABLE IF NOT EXISTS users (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  email                 TEXT    NOT NULL UNIQUE,
  display_name          TEXT,
  avatar_url            TEXT,
  first_run_done        INTEGER NOT NULL DEFAULT 0,
  last_review_date      TEXT    NOT NULL DEFAULT '',
  streak_count          INTEGER NOT NULL DEFAULT 0,
  total_reviews         INTEGER NOT NULL DEFAULT 0,
  reviews_today         INTEGER NOT NULL DEFAULT 0,
  reviews_this_week     INTEGER NOT NULL DEFAULT 0,
  created_at            TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

CREATE TABLE IF NOT EXISTS words (
  id      TEXT    PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  data    TEXT    NOT NULL,
  UNIQUE(user_id, id)
);

CREATE TABLE IF NOT EXISTS texts (
  id      TEXT    PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  data    TEXT    NOT NULL,
  UNIQUE(user_id, id)
);

CREATE TABLE IF NOT EXISTS pending (
  id      TEXT    PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  data    TEXT    NOT NULL,
  UNIQUE(user_id, id)
);
`)
	return err
}

// ---------------- SQLStore ----------------

// SQLStore implementa o mesmo contrato que o Store baseado em arquivo, mas
// persiste os dados no SQLite. Os handlers em main.go não sabem a diferença.
type SQLStore struct {
	db *sql.DB
}

func NewSQLStore(db *sql.DB) *SQLStore {
	return &SQLStore{db: db}
}

// tableFor mapeia o nome do campo ("words", "texts", "pending") para a tabela.
func tableFor(field string) string {
	switch field {
	case "words":
		return "words"
	case "texts":
		return "texts"
	default:
		return "pending"
	}
}

// extractID lê o campo "id" de um objeto JSON cru.
func extractID(raw json.RawMessage) (string, error) {
	var obj struct {
		ID interface{} `json:"id"`
	}
	if err := json.Unmarshal(raw, &obj); err != nil {
		return "", err
	}
	return fmt.Sprint(obj.ID), nil
}

// LoadCollections devolve as três coleções do usuário como slices de JSON cru.
func (s *SQLStore) LoadCollections(userID int) (words, texts, pending []json.RawMessage, err error) {
	load := func(table string) ([]json.RawMessage, error) {
		rows, qErr := s.db.Query(
			"SELECT data FROM "+table+" WHERE user_id = ? ORDER BY rowid", userID)
		if qErr != nil {
			return nil, qErr
		}
		defer rows.Close()

		var result []json.RawMessage
		for rows.Next() {
			var raw string
			if sErr := rows.Scan(&raw); sErr != nil {
				return nil, sErr
			}
			result = append(result, json.RawMessage(raw))
		}
		if result == nil {
			result = []json.RawMessage{}
		}
		return result, rows.Err()
	}

	if words, err = load("words"); err != nil {
		return
	}
	if texts, err = load("texts"); err != nil {
		return
	}
	pending, err = load("pending")
	return
}

// SaveCollections substitui (DELETE + INSERT) as três coleções do usuário em
// uma única transação, replicando o comportamento de PUT total do Store antigo.
func (s *SQLStore) SaveCollections(userID int, words, texts, pending []json.RawMessage) error {
	tx, err := s.db.Begin()
	if err != nil {
		return err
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
		{"words", words},
		{"texts", texts},
		{"pending", pending},
	}

	for _, c := range collections {
		if _, err = tx.Exec("DELETE FROM "+c.table+" WHERE user_id = ?", userID); err != nil {
			return err
		}
		for _, raw := range c.items {
			id, idErr := extractID(raw)
			if idErr != nil {
				return fmt.Errorf("SaveCollections: item sem id na tabela %s: %w", c.table, idErr)
			}
			if _, err = tx.Exec(
				"INSERT OR REPLACE INTO "+c.table+" (id, user_id, data) VALUES (?, ?, ?)",
				id, userID, string(raw),
			); err != nil {
				return err
			}
		}
	}

	return tx.Commit()
}

// AddItem insere (ou substitui) um único item na coleção indicada.
// Equivale a um PUT cirúrgico — não toca nos outros itens da coleção.
func (s *SQLStore) AddItem(userID int, field string, raw json.RawMessage) error {
	id, err := extractID(raw)
	if err != nil || id == "" {
		return fmt.Errorf("AddItem: item sem id válido em %s: %w", field, err)
	}
	table := tableFor(field)
	_, err = s.db.Exec(
		"INSERT OR REPLACE INTO "+table+" (id, user_id, data) VALUES (?, ?, ?)",
		id, userID, string(raw),
	)
	return err
}

// DeleteItem remove um único item da coleção pelo id.
// Retorna (true, nil) se encontrou e removeu, (false, nil) se não existia.
func (s *SQLStore) DeleteItem(userID int, field, id string) (bool, error) {
	table := tableFor(field)
	res, err := s.db.Exec(
		"DELETE FROM "+table+" WHERE user_id = ? AND id = ?", userID, id,
	)
	if err != nil {
		return false, err
	}
	n, _ := res.RowsAffected()
	return n > 0, nil
}

// Patch aplica um merge parcial no item identificado por (userID, field, id).
// Campos com valor null são removidos; "id" nunca é alterado.
// Retorna (true, nil) se encontrou, (false, nil) se 404.
func (s *SQLStore) Patch(userID int, field, id string, patch map[string]interface{}) (bool, error) {
	table := tableFor(field)

	var raw string
	err := s.db.QueryRow(
		"SELECT data FROM "+table+" WHERE user_id = ? AND id = ?", userID, id,
	).Scan(&raw)
	if err == sql.ErrNoRows {
		return false, nil
	}
	if err != nil {
		return false, err
	}

	var item map[string]interface{}
	if err := json.Unmarshal([]byte(raw), &item); err != nil {
		return false, err
	}

	// aplica o patch — null remove o campo, qualquer outro valor sobrescreve
	for k, v := range patch {
		if k == "id" {
			continue // nunca altera o id
		}
		if v == nil {
			delete(item, k)
		} else {
			item[k] = v
		}
	}
	item["updatedAt"] = time.Now().UTC().Format(time.RFC3339)

	b, err := json.Marshal(item)
	if err != nil {
		return false, err
	}

	_, err = s.db.Exec(
		"UPDATE "+table+" SET data = ? WHERE user_id = ? AND id = ?",
		string(b), userID, id,
	)
	return true, err
}

// ---------------- UserRecord ----------------

// UserRecord espelha a linha da tabela users.
type UserRecord struct {
	ID                int
	Email             string
	DisplayName       string
	AvatarURL         string
	FirstRunDone      bool
	LastReviewDate    string
	StreakCount       int
	TotalReviews      int
	ReviewsToday      int
	ReviewsThisWeek   int
}

// GetOrCreateUser devolve o UserRecord existente ou cria um novo para o e-mail.
func (s *SQLStore) GetOrCreateUser(email string) (UserRecord, error) {
	var u UserRecord
	err := s.db.QueryRow(`
		SELECT id, email, COALESCE(display_name,''), COALESCE(avatar_url,''),
		       first_run_done, last_review_date, streak_count,
		       total_reviews, reviews_today, reviews_this_week
		FROM users WHERE email = ?`, email,
	).Scan(&u.ID, &u.Email, &u.DisplayName, &u.AvatarURL,
		&u.FirstRunDone, &u.LastReviewDate, &u.StreakCount,
		&u.TotalReviews, &u.ReviewsToday, &u.ReviewsThisWeek)

	if err == nil {
		return u, nil
	}
	if err != sql.ErrNoRows {
		return u, err
	}

	// cria novo usuário
	res, insErr := s.db.Exec(
		"INSERT INTO users (email) VALUES (?)", email)
	if insErr != nil {
		return u, insErr
	}
	id, _ := res.LastInsertId()
	u.ID = int(id)
	u.Email = email
	return u, nil
}

// SaveUserStats persiste os campos de estatísticas de revisão do usuário.
func (s *SQLStore) SaveUserStats(u UserRecord) error {
	_, err := s.db.Exec(`
		UPDATE users SET
		  first_run_done    = ?,
		  last_review_date  = ?,
		  streak_count      = ?,
		  total_reviews     = ?,
		  reviews_today     = ?,
		  reviews_this_week = ?
		WHERE id = ?`,
		boolToInt(u.FirstRunDone),
		u.LastReviewDate,
		u.StreakCount,
		u.TotalReviews,
		u.ReviewsToday,
		u.ReviewsThisWeek,
		u.ID,
	)
	return err
}

func boolToInt(b bool) int {
	if b {
		return 1
	}
	return 0
}

// upsertUser insere ou atualiza display_name e avatar_url para o e-mail dado.
// Retorna o ID do usuário (novo ou existente).
func (s *SQLStore) upsertUser(email, displayName, avatarURL string) (int, error) {
	_, err := s.db.Exec(`
		INSERT INTO users (email, display_name, avatar_url)
		VALUES (?, ?, ?)
		ON CONFLICT(email) DO UPDATE SET
		  display_name = excluded.display_name,
		  avatar_url   = excluded.avatar_url`,
		email, displayName, avatarURL,
	)
	if err != nil {
		return 0, err
	}

	var id int
	err = s.db.QueryRow("SELECT id FROM users WHERE email = ?", email).Scan(&id)
	return id, err
}

// getUserByID devolve o UserRecord para o ID dado, ou erro se não existir.
func (s *SQLStore) getUserByID(id int) (UserRecord, error) {
	var u UserRecord
	err := s.db.QueryRow(`
		SELECT id, email, COALESCE(display_name,''), COALESCE(avatar_url,''),
		       first_run_done, last_review_date, streak_count,
		       total_reviews, reviews_today, reviews_this_week
		FROM users WHERE id = ?`, id,
	).Scan(
		&u.ID, &u.Email, &u.DisplayName, &u.AvatarURL,
		&u.FirstRunDone, &u.LastReviewDate, &u.StreakCount,
		&u.TotalReviews, &u.ReviewsToday, &u.ReviewsThisWeek,
	)
	return u, err
}

// ---------------- seed de textos padrão ----------------

// defaultSeedTexts contém os 3 textos HSK iniciais, com os JSONs exatos
// extraídos do data.json original (campos preservados fielmente).
var defaultSeedTexts = []json.RawMessage{
	json.RawMessage(`{"createdAt":1700000000000,"id":"seed-text-001","original":"大家好！我叫大卫。我是巴西人。我今年二十五岁。我是一个学生，我在大学学习汉语。认识你们很高兴！","pinyin":"Dàjiā hǎo! Wǒ jiào Dàwèi. Wǒ shì Bāxī rén. Wǒ jīnnián èrshíwǔ suì. Wǒ shì yígè xuéshēng, wǒ zài dàxué xuéxí hànyǔ. Rènshi nǐmen hěn gāoxìng!","readingStatus":"not-started","tags":["HSK 1","Apresentação","Básico"],"title":"Apresentação Pessoal (自我介绍)","translation":"Olá a todos! Meu nome é Davi. Eu sou brasileiro. Eu tenho 25 anos este ano. Eu sou estudante, estudo chinês na universidade. Muito prazer em conhecê-los!"}`),
	json.RawMessage(`{"createdAt":1700000001000,"id":"seed-text-002","original":"我家有四口人：爸爸、妈妈、哥哥和我。我爸爸是医生，妈妈是老师。我哥哥也是学生。我们都喜欢吃中国菜。周末我们经常一起看电影。","pinyin":"Wǒ jiā yǒu sì kǒu rén: bàba, māma, gēge hé wǒ. Wǒ bàba shì yīshēng, māma shì lǎoshī. Wǒ gēge yě shì xuéshēng. Wǒmen dōu xǐhuan chī Zhōngguó cài. Zhōumò wǒmen jīngcháng yìqǐ kàn diànyǐng.","readingStatus":"not-started","tags":["HSK 1","HSK 2","Família","Cotidiano"],"title":"Minha Família (我的家人)","translation":"Minha família tem quatro pessoas: pai, mãe, irmão mais velho e eu. Meu pai é médico, minha mãe é professora. Meu irmão mais velho também é estudante. Todos nós gostamos de comer comida chinesa. Aos finais de semana, nós frequentemente assistimos a filmes juntos."}`),
	json.RawMessage(`{"createdAt":1700000002000,"id":"seed-text-003","original":"我每天早上七点起床，七点半吃早饭。八点我去学校。我上午有四节课。中午十二点我在学校吃午饭。下午三点我回家。晚上我做作业，十一点睡觉。","pinyin":"Wǒ měitiān zǎoshang qī diǎn qǐchuáng, qī diǎn bàn chī zǎofàn. Bā diǎn wǒ qù xuéxiào. Wǒ shàngwǔ yǒu sì jié kè. Zhōngwǔ shí'èr diǎn wǒ zài xuéxiào chī wǔfàn. Xiàwǔ sān diǎn wǒ huíjiā. Wǎnshang wǒ zuò zuòyè, shíyī diǎn shuìjiào.","readingStatus":"not-started","tags":["HSK 2","Rotina","Tempo"],"title":"Minha Rotina (我的日常)","translation":"Eu acordo todos os dias às sete da manhã e tomo café da manhã às sete e meia. Às oito horas eu vou para a escola. Eu tenho quatro aulas de manhã. Ao meio-dia, almoço na escola. Às três da tarde eu volto para casa. À noite eu faço o dever de casa e durmo às onze."}`),
}

// SeedDefaultTexts insere os 3 textos HSK padrão para o usuário se a
// tabela texts dele estiver vazia. Idempotente: não faz nada se já houver textos.
func (s *SQLStore) SeedDefaultTexts(userID int) error {
	var count int
	if err := s.db.QueryRow("SELECT COUNT(*) FROM texts WHERE user_id = ?", userID).Scan(&count); err != nil {
		return err
	}
	if count > 0 {
		return nil // já tem textos (seed ou próprios) — nada a fazer
	}

	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer func() {
		if err != nil {
			_ = tx.Rollback()
		}
	}()

	for _, raw := range defaultSeedTexts {
		id, idErr := extractID(raw)
		if idErr != nil || id == "" {
			continue
		}
		if _, err = tx.Exec(
			"INSERT OR IGNORE INTO texts (id, user_id, data) VALUES (?, ?, ?)",
			id, userID, string(raw),
		); err != nil {
			return fmt.Errorf("SeedDefaultTexts insert %s: %w", id, err)
		}
	}

	return tx.Commit()
}
