package main

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/joho/godotenv"
)

// ---------------- helpers HTTP ----------------

func writeJSON(w http.ResponseWriter, status int, v interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeErr(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

// ---------------- collection handlers ----------------
// GET  /api/{words|texts|pending}   → devolve o array do usuário ([] se não autenticado)
// PUT  /api/{words|texts|pending}   → substitui o array inteiro (401 se não autenticado)

func collectionHandler(ss *SQLStore, field string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		switch r.Method {

		case http.MethodGet:
			userID, ok := currentUserID(r)
			if !ok {
				// não autenticado → array vazio (não quebra o app antes do login)
				writeJSON(w, 200, []json.RawMessage{})
				return
			}
			words, texts, pending, err := ss.LoadCollections(userID)
			if err != nil {
				writeErr(w, 500, err.Error())
				return
			}
			switch field {
			case "words":
				writeJSON(w, 200, words)
			case "texts":
				writeJSON(w, 200, texts)
			default:
				writeJSON(w, 200, pending)
			}

		case http.MethodPut:
			userID, ok := currentUserID(r)
			if !ok {
				writeErr(w, 401, "não autenticado")
				return
			}

			var items []json.RawMessage
			if err := json.NewDecoder(r.Body).Decode(&items); err != nil {
				writeErr(w, 400, "corpo inválido: "+err.Error())
				return
			}
			if items == nil {
				items = []json.RawMessage{}
			}

			// carrega as outras duas coleções para não apagá-las
			words, texts, pending, err := ss.LoadCollections(userID)
			if err != nil {
				writeErr(w, 500, err.Error())
				return
			}

			switch field {
			case "words":
				words = items
			case "texts":
				texts = items
			default:
				pending = items
			}

			if err := ss.SaveCollections(userID, words, texts, pending); err != nil {
				writeErr(w, 500, err.Error())
				return
			}

			writeJSON(w, 200, items)

		default:
			writeErr(w, 405, "método não permitido")
		}
	}
}

// ---------------- create handler ----------------
// POST /api/{words|texts|pending}  → cria um item individual (não sobrescreve a coleção)
// Body: objeto JSON com campo "id" obrigatório.
// Idempotente: INSERT OR REPLACE, logo re-enviar o mesmo id é seguro.

func createHandler(ss *SQLStore, field string) http.HandlerFunc {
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

		var raw json.RawMessage
		if err := json.NewDecoder(r.Body).Decode(&raw); err != nil {
			writeErr(w, 400, "corpo inválido: "+err.Error())
			return
		}

		if err := ss.AddItem(userID, field, raw); err != nil {
			writeErr(w, 500, err.Error())
			return
		}

		writeJSON(w, 201, raw)
	}
}

// ---------------- delete handler ----------------
// DELETE /api/{words|texts|pending}/:id  → remove item individual

func deleteHandler(ss *SQLStore, field string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodDelete {
			writeErr(w, 405, "método não permitido")
			return
		}

		userID, ok := currentUserID(r)
		if !ok {
			writeErr(w, 401, "não autenticado")
			return
		}

		id := strings.TrimPrefix(r.URL.Path, "/api/"+field+"/")
		id = strings.TrimSuffix(id, "/")
		if id == "" {
			writeErr(w, 400, "id obrigatório em /api/"+field+"/:id")
			return
		}

		found, err := ss.DeleteItem(userID, field, id)
		if err != nil {
			writeErr(w, 500, err.Error())
			return
		}
		if !found {
			writeErr(w, 404, "item não encontrado")
			return
		}

		writeJSON(w, 200, map[string]string{"status": "ok"})
	}
}

// ---------------- patch handler ----------------
// PATCH /api/{words|texts|pending}/:id  → merge parcial no item (401 se não autenticado)

func patchHandler(ss *SQLStore, field string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPatch {
			writeErr(w, 405, "método não permitido")
			return
		}

		userID, ok := currentUserID(r)
		if !ok {
			writeErr(w, 401, "não autenticado")
			return
		}

		id := strings.TrimPrefix(r.URL.Path, "/api/"+field+"/")
		id = strings.TrimSuffix(id, "/")
		if id == "" {
			writeErr(w, 400, "id obrigatório em /api/"+field+"/:id")
			return
		}

		var patch map[string]interface{}
		if err := json.NewDecoder(r.Body).Decode(&patch); err != nil {
			writeErr(w, 400, "corpo inválido: "+err.Error())
			return
		}
		delete(patch, "id") // nunca alterar o id

		found, err := ss.Patch(userID, field, id, patch)
		if err != nil {
			writeErr(w, 500, err.Error())
			return
		}
		if !found {
			writeErr(w, 404, field[:len(field)-1]+" não encontrado") // "word", "text", "pendin"
			return
		}

		writeJSON(w, 200, map[string]string{"status": "ok"})
	}
}

// ---------------- review stats ----------------

// isoWeekKey retorna "YYYY-Www" (semana ISO 8601) para uma data "YYYY-MM-DD".
func isoWeekKey(dateStr string) string {
	t, err := time.Parse("2006-01-02", dateStr)
	if err != nil {
		return ""
	}
	year, week := t.ISOWeek()
	return fmt.Sprintf("%d-W%02d", year, week)
}

// applyReviewCounters aplica resets diário/semanal e incrementa contadores no UserRecord.
// Equivale ao antigo recordReview, mas opera sobre UserRecord em vez de Data.
func applyReviewCounters(u *UserRecord) {
	today := time.Now().UTC().Format("2006-01-02")
	last := u.LastReviewDate

	// reset diário
	if last != "" && last != today {
		u.ReviewsToday = 0
	}
	// reset semanal (ISO week)
	if last != "" && isoWeekKey(last) != isoWeekKey(today) {
		u.ReviewsThisWeek = 0
	}

	u.TotalReviews++
	u.ReviewsToday++
	u.ReviewsThisWeek++

	// streak
	switch {
	case last == today:
		// já revisou hoje — não muda
	case last == "":
		u.StreakCount = 1
		u.LastReviewDate = today
	default:
		lastTime, parseErr := time.Parse("2006-01-02", last)
		if parseErr != nil {
			u.StreakCount = 1
		} else {
			todayTime, _ := time.Parse("2006-01-02", today)
			diff := todayTime.Sub(lastTime).Hours() / 24
			if diff <= 1 {
				u.StreakCount++
			} else {
				u.StreakCount = 1
			}
		}
		u.LastReviewDate = today
	}
}

// POST /api/review  – {"wordId": "...", "rating": 0|1|2, ...patch}
// Aplica o patch na palavra e registra a revisão nas estatísticas do usuário.
func reviewHandler(ss *SQLStore) http.HandlerFunc {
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

		var body map[string]interface{}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeErr(w, 400, "corpo inválido: "+err.Error())
			return
		}

		wordID, _ := body["wordId"].(string)
		if wordID == "" {
			writeErr(w, 400, "campo wordId obrigatório")
			return
		}
		delete(body, "wordId")
		delete(body, "id")

		if len(body) > 0 {
			found, err := ss.Patch(userID, "words", wordID, body)
			if err != nil {
				writeErr(w, 500, err.Error())
				return
			}
			if !found {
				writeErr(w, 404, "palavra não encontrada: "+wordID)
				return
			}
		}

		u, err := ss.getUserByID(userID)
		if err != nil {
			writeErr(w, 500, err.Error())
			return
		}

		applyReviewCounters(&u)

		if err := ss.SaveUserStats(u); err != nil {
			writeErr(w, 500, err.Error())
			return
		}

		writeJSON(w, 200, map[string]interface{}{
			"totalWordsReviewed":    u.TotalReviews,
			"wordsReviewedToday":    u.ReviewsToday,
			"wordsReviewedThisWeek": u.ReviewsThisWeek,
			"streakCount":           u.StreakCount,
			"lastReviewDate":        u.LastReviewDate,
		})
	}
}

// GET /api/stats – estatísticas do usuário autenticado ([] vazio se não autenticado)
func statsHandler(ss *SQLStore) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			writeErr(w, 405, "método não permitido")
			return
		}

		userID, ok := currentUserID(r)
		if !ok {
			// não autenticado → zeros (não quebra o app)
			writeJSON(w, 200, map[string]interface{}{
				"totalWordsReviewed":    0,
				"wordsReviewedToday":    0,
				"wordsReviewedThisWeek": 0,
				"streakCount":           0,
				"lastReviewDate":        "",
			})
			return
		}

		u, err := ss.getUserByID(userID)
		if err != nil {
			writeErr(w, 500, err.Error())
			return
		}

		writeJSON(w, 200, map[string]interface{}{
			"totalWordsReviewed":    u.TotalReviews,
			"wordsReviewedToday":    u.ReviewsToday,
			"wordsReviewedThisWeek": u.ReviewsThisWeek,
			"streakCount":           u.StreakCount,
			"lastReviewDate":        u.LastReviewDate,
		})
	}
}

// ---------------- first-run flag ----------------
// GET  /api/first-run  → {"firstRunDone": bool}   (false se não autenticado)
// POST /api/first-run  → marca first_run_done = 1  (401 se não autenticado)

func firstRunHandler(ss *SQLStore) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		switch r.Method {

		case http.MethodGet:
			userID, ok := currentUserID(r)
			if !ok {
				writeJSON(w, 200, map[string]bool{"firstRunDone": false})
				return
			}
			u, err := ss.getUserByID(userID)
			if err != nil {
				writeErr(w, 500, err.Error())
				return
			}
			writeJSON(w, 200, map[string]bool{"firstRunDone": u.FirstRunDone})

		case http.MethodPost:
			userID, ok := currentUserID(r)
			if !ok {
				writeErr(w, 401, "não autenticado")
				return
			}
			u, err := ss.getUserByID(userID)
			if err != nil {
				writeErr(w, 500, err.Error())
				return
			}
			u.FirstRunDone = true
			if err := ss.SaveUserStats(u); err != nil {
				writeErr(w, 500, err.Error())
				return
			}
			writeJSON(w, 200, map[string]bool{"firstRunDone": true})

		default:
			writeErr(w, 405, "método não permitido")
		}
	}
}

// ---------------- streak ----------------
// GET  /api/streak  → {"streakCount": N, "lastReviewDate": "YYYY-MM-DD"}
// POST /api/streak  → recalcula streak com base na data de hoje e salva

func streakHandler(ss *SQLStore) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		switch r.Method {

		case http.MethodGet:
			userID, ok := currentUserID(r)
			if !ok {
				writeJSON(w, 200, map[string]interface{}{
					"streakCount":    0,
					"lastReviewDate": "",
				})
				return
			}
			u, err := ss.getUserByID(userID)
			if err != nil {
				writeErr(w, 500, err.Error())
				return
			}
			writeJSON(w, 200, map[string]interface{}{
				"streakCount":    u.StreakCount,
				"lastReviewDate": u.LastReviewDate,
			})

		case http.MethodPost:
			userID, ok := currentUserID(r)
			if !ok {
				writeErr(w, 401, "não autenticado")
				return
			}
			u, err := ss.getUserByID(userID)
			if err != nil {
				writeErr(w, 500, err.Error())
				return
			}

			today := time.Now().UTC().Format("2006-01-02")
			last := u.LastReviewDate

			switch {
			case last == today:
				// já revisou hoje — não incrementa
			case last == "":
				u.StreakCount = 1
				u.LastReviewDate = today
			default:
				lastTime, parseErr := time.Parse("2006-01-02", last)
				if parseErr != nil {
					u.StreakCount = 1
					u.LastReviewDate = today
					break
				}
				todayTime, _ := time.Parse("2006-01-02", today)
				diff := todayTime.Sub(lastTime).Hours() / 24
				if diff <= 1 {
					u.StreakCount++
					u.LastReviewDate = today
				} else {
					u.StreakCount = 1
					u.LastReviewDate = today
				}
			}

			if err := ss.SaveUserStats(u); err != nil {
				writeErr(w, 500, err.Error())
				return
			}
			writeJSON(w, 200, map[string]interface{}{
				"streakCount":    u.StreakCount,
				"lastReviewDate": u.LastReviewDate,
			})

		default:
			writeErr(w, 405, "método não permitido")
		}
	}
}

// ---------------- main ----------------

func main() {
	// carrega variáveis do .env (ignorado silenciosamente se não existir — produção usa env reais)
	if err := godotenv.Load(); err != nil {
		log.Println("info: .env não encontrado, usando variáveis de ambiente do sistema")
	}

	// banco SQLite
	db, err := InitDB("shengciben.db")
	if err != nil {
		log.Fatalf("não consegui abrir banco: %v", err)
	}
	defer db.Close()
	ss := NewSQLStore(db)

	// auth (OAuth + cookie HMAC)
	initAuth()

	// caminho do data.json legado (configurável por variável de ambiente)
	dataPath := os.Getenv("DATA_PATH")
	if dataPath == "" {
		dataPath = "data.json"
	}

	mux := http.NewServeMux()

	// rotas de autenticação
	mux.HandleFunc("/api/auth/google", handleGoogleLogin)
	mux.HandleFunc("/api/auth/google/callback", func(w http.ResponseWriter, r *http.Request) {
		handleGoogleCallback(w, r, ss)
	})
	mux.HandleFunc("/api/me", func(w http.ResponseWriter, r *http.Request) {
		handleMe(w, r, ss)
	})
	mux.HandleFunc("/api/auth/logout", handleLogout)

	// rotas de dados — todas via SQLite, filtradas por user_id
	// GET/PUT = coleção inteira; POST = criar item individual (não sobrescreve)
	for _, field := range []string{"words", "texts", "pending"} {
		f := field // captura para closure
		coll := collectionHandler(ss, f)
		create := createHandler(ss, f)
		mux.HandleFunc("/api/"+f, func(w http.ResponseWriter, r *http.Request) {
			if r.Method == http.MethodPost {
				create(w, r)
			} else {
				coll(w, r)
			}
		})
	}
	mux.HandleFunc("/api/words/", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodDelete {
			deleteHandler(ss, "words")(w, r)
		} else {
			patchHandler(ss, "words")(w, r)
		}
	})
	mux.HandleFunc("/api/texts/", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodDelete {
			deleteHandler(ss, "texts")(w, r)
		} else {
			patchHandler(ss, "texts")(w, r)
		}
	})
	mux.HandleFunc("/api/pending/", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodDelete {
			deleteHandler(ss, "pending")(w, r)
		} else {
			patchHandler(ss, "pending")(w, r)
		}
	})
	mux.HandleFunc("/api/first-run", firstRunHandler(ss))
	mux.HandleFunc("/api/streak", streakHandler(ss))
	mux.HandleFunc("/api/review", reviewHandler(ss))
	mux.HandleFunc("/api/stats", statsHandler(ss))
	mux.HandleFunc("/api/migrate", migrateHandler(ss, dataPath))

	// arquivos estáticos
	// Resolve o diretório: env STATIC_DIR → "../static" (dev) → "static" (fallback)
	staticDir := os.Getenv("STATIC_DIR")
	if staticDir == "" {
		// tenta o irmão "../static" (quando executado dentro de api/)
		if info, err := os.Stat("../static/index.html"); err == nil && !info.IsDir() {
			staticDir = "../static"
		} else {
			staticDir = "static"
		}
	}
	log.Printf("📂 static dir: %s", staticDir)
	fileServer := http.FileServer(http.Dir(staticDir))
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		path := r.URL.Path
		if path == "/" || path == "/index.html" {
			w.Header().Set("Cache-Control", "no-cache, no-store, must-revalidate")
			w.Header().Set("Pragma", "no-cache")
			w.Header().Set("Expires", "0")
		} else {
			w.Header().Set("Cache-Control", "public, max-age=3600")
		}
		fileServer.ServeHTTP(w, r)
	})

	addr := os.Getenv("LISTEN_ADDR")
	if addr == "" {
		addr = "0.0.0.0:3000"
	}

	fmt.Printf("生词本 rodando em http://%s  (legado: %s)\n", addr, dataPath)
	log.Fatal(http.ListenAndServe(addr, mux))
}
