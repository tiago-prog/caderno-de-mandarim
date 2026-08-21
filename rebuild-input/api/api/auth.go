package main

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"

	"golang.org/x/oauth2"
	"golang.org/x/oauth2/google"
)

// ---------------- configuração ----------------

var oauthConfig *oauth2.Config
var sessionSecret []byte

func initAuth() {
	clientID := os.Getenv("GOOGLE_CLIENT_ID")
	clientSecret := os.Getenv("GOOGLE_CLIENT_SECRET")

	oauthConfig = &oauth2.Config{
		ClientID:     clientID,
		ClientSecret: clientSecret,
		RedirectURL:  "http://localhost:3000/api/auth/google/callback",
		Scopes:       []string{"openid", "email", "profile"},
		Endpoint:     google.Endpoint,
	}

	secret := os.Getenv("SESSION_SECRET")
	if secret == "" {
		log.Println("⚠️  SESSION_SECRET não definido — usando chave fixa de desenvolvimento. NÃO use em produção.")
		sessionSecret = []byte("dev-insecure-secret-do-not-use-in-prod")
	} else {
		sessionSecret = []byte(secret)
	}
}

// ---------------- helpers de cookie ----------------

const sessionCookieName = "session"

// signSession gera a assinatura HMAC-SHA256 de "<userID>.<timestamp>".
func signSession(userID int, ts int64) string {
	payload := fmt.Sprintf("%d.%d", userID, ts)
	mac := hmac.New(sha256.New, sessionSecret)
	mac.Write([]byte(payload))
	return hex.EncodeToString(mac.Sum(nil))
}

// setSessionCookie escreve o cookie de sessão com valor "<userID>.<ts>.<sig>".
func setSessionCookie(w http.ResponseWriter, userID int) {
	ts := time.Now().Unix()
	sig := signSession(userID, ts)
	value := fmt.Sprintf("%d.%d.%s", userID, ts, sig)

	http.SetCookie(w, &http.Cookie{
		Name:     sessionCookieName,
		Value:    value,
		Path:     "/",
		MaxAge:   2592000, // 30 dias
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	})
}

// clearSessionCookie apaga o cookie de sessão.
func clearSessionCookie(w http.ResponseWriter) {
	http.SetCookie(w, &http.Cookie{
		Name:     sessionCookieName,
		Value:    "",
		Path:     "/",
		MaxAge:   0,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	})
}

// currentUserID lê e valida o cookie de sessão.
// Retorna (userID, true) se válido, (0, false) caso contrário.
func currentUserID(r *http.Request) (int, bool) {
	cookie, err := r.Cookie(sessionCookieName)
	if err != nil {
		return 0, false
	}

	parts := strings.SplitN(cookie.Value, ".", 3)
	if len(parts) != 3 {
		return 0, false
	}

	userID, err := strconv.Atoi(parts[0])
	if err != nil || userID <= 0 {
		return 0, false
	}

	ts, err := strconv.ParseInt(parts[1], 10, 64)
	if err != nil {
		return 0, false
	}

	expected := signSession(userID, ts)
	if !hmac.Equal([]byte(expected), []byte(parts[2])) {
		return 0, false
	}

	return userID, true
}

// ---------------- state CSRF simples ----------------

// generateState cria um token aleatório de 16 bytes para o parâmetro state do OAuth.
func generateState() string {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		return "fallback-state"
	}
	return hex.EncodeToString(b)
}

// ---------------- handlers ----------------

// GET /api/auth/google — redireciona para o Google
func handleGoogleLogin(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeErr(w, 405, "método não permitido")
		return
	}

	state := generateState()
	// Armazena o state num cookie HttpOnly de curta duração para validação no callback.
	http.SetCookie(w, &http.Cookie{
		Name:     "oauth_state",
		Value:    state,
		Path:     "/",
		MaxAge:   600, // 10 minutos
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	})

	url := oauthConfig.AuthCodeURL(state, oauth2.AccessTypeOnline)
	http.Redirect(w, r, url, http.StatusTemporaryRedirect)
}

// googleUserInfo é o subconjunto de campos que nos interessa do userinfo do Google.
type googleUserInfo struct {
	Email   string `json:"email"`
	Name    string `json:"name"`
	Picture string `json:"picture"`
}

// GET /api/auth/google/callback — troca o code por token, busca userinfo, cria sessão
func handleGoogleCallback(w http.ResponseWriter, r *http.Request, ss *SQLStore) {
	if r.Method != http.MethodGet {
		writeErr(w, 405, "método não permitido")
		return
	}

	// Valida state
	stateCookie, err := r.Cookie("oauth_state")
	if err != nil || stateCookie.Value != r.URL.Query().Get("state") {
		writeErr(w, 400, "state inválido ou expirado")
		return
	}
	// Limpa o cookie de state
	http.SetCookie(w, &http.Cookie{
		Name:     "oauth_state",
		Value:    "",
		Path:     "/",
		MaxAge:   0,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	})

	code := r.URL.Query().Get("code")
	if code == "" {
		writeErr(w, 400, "code ausente na callback")
		return
	}

	// Troca code por token
	token, err := oauthConfig.Exchange(context.Background(), code)
	if err != nil {
		writeErr(w, 500, "falha ao trocar code por token: "+err.Error())
		return
	}

	// Busca informações do usuário no Google
	client := oauthConfig.Client(context.Background(), token)
	resp, err := client.Get("https://www.googleapis.com/oauth2/v2/userinfo")
	if err != nil {
		writeErr(w, 500, "falha ao buscar userinfo: "+err.Error())
		return
	}
	defer resp.Body.Close()

	var info googleUserInfo
	if err := json.NewDecoder(resp.Body).Decode(&info); err != nil {
		writeErr(w, 500, "falha ao decodificar userinfo: "+err.Error())
		return
	}
	if info.Email == "" {
		writeErr(w, 500, "Google não retornou e-mail")
		return
	}

	// Upsert do usuário no banco
	userID, err := ss.upsertUser(info.Email, info.Name, info.Picture)
	if err != nil {
		writeErr(w, 500, "falha ao salvar usuário: "+err.Error())
		return
	}

	// Semeia os textos HSK padrão para contas novas (idempotente)
	if err := ss.SeedDefaultTexts(userID); err != nil {
		// não fatal — loga mas deixa o login continuar
		log.Printf("SeedDefaultTexts uid=%d: %v", userID, err)
	}

	setSessionCookie(w, userID)
	http.Redirect(w, r, "/", http.StatusSeeOther)
}

// GET /api/me — retorna dados do usuário autenticado ou 401
func handleMe(w http.ResponseWriter, r *http.Request, ss *SQLStore) {
	if r.Method != http.MethodGet {
		writeErr(w, 405, "método não permitido")
		return
	}

	userID, ok := currentUserID(r)
	if !ok {
		writeErr(w, 401, "não autenticado")
		return
	}

	user, err := ss.getUserByID(userID)
	if err != nil {
		writeErr(w, 500, "falha ao buscar usuário: "+err.Error())
		return
	}

	writeJSON(w, 200, map[string]interface{}{
		"id":           user.ID,
		"email":        user.Email,
		"display_name": user.DisplayName,
		"avatar_url":   user.AvatarURL,
	})
}

// POST /api/auth/logout — apaga o cookie de sessão
func handleLogout(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeErr(w, 405, "método não permitido")
		return
	}
	clearSessionCookie(w)
	writeJSON(w, 200, map[string]string{"status": "ok"})
}
