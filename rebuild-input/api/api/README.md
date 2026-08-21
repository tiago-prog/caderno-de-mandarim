# 生词本 · Shēngcíběn — Caderno de Mandarim

Assistente de leitura de mandarim **sem IA**. Todo o pinyin é gerado localmente no navegador (`pinyin-pro`), a pronúncia usa o sintetizador de voz do navegador (`speechSynthesis`) e arquivos de áudio de sílabas de domínio público, e as traduções são feitas manualmente ou pelo Google Tradutor.

## Como rodar

### Opção 1 — Binário pronto (recomendado)

```bash
./shengciben        # ou shengciben.exe no Windows
```

Abra http://localhost:3000 no navegador.

### Opção 2 — Compilar do código fonte

Requer Go 1.21 ou superior instalado:

```bash
go build -o shengciben .
./shengciben
```

O aplicativo é um único binário: ele serve a interface web e a API de persistência, e grava os dados em `shengciben.db` (SQLite) na mesma pasta. O acesso é protegido por Google OAuth 2.0.

## Estrutura

| Arquivo | Descrição |
|---|---|
| `main.go` | Backend Go — servidor HTTP, API REST (`/api/words`, `/api/texts`, `/api/pending`), autenticação Google OAuth 2.0, persistência em SQLite |
| `auth.go` | Fluxo OAuth 2.0 — callback do Google, geração e validação de sessão |
| `database.go` | Camada de dados SQLite — schema, migrações e queries |
| `static/index.html` | Interface completa (HTML + CSS) — dashboard, leitor, vocabulário, revisão, ferramenta fonética |
| `static/script.js` | Lógica do app — pinyin local, seleção de hanzi por 2 cliques, popup de ações, SRS de repetição espaçada |
| `shengciben.db` | Banco de dados SQLite (gerado automaticamente na primeira execução) |
| `data.json.migrated` | Backup do caderno original em JSON, gerado na migração para SQLite |

## Funcionalidades

- **Leitor com pinyin**: cada caractere é renderizado com `<ruby>`, exibindo o pinyin sobre o hanzi; tamanhos de hanzi, pinyin e tradução ajustáveis de forma independente.
- **Seleção de hanzi por 2 cliques**: toque em um caractere para começar e em outro para terminar (funciona em várias linhas). O popup permite **marcar** (captura rápida em pendentes), **cadastrar** (abre o modal pré-preenchido), **copiar apenas o hanzi** (sem o pinyin do ruby), **traduzir** (abre o Google Tradutor com o trecho preenchido) e **ouvir** (TTS).
- **Pinyin 100% local**: gerado no navegador por `pinyin-pro` — nada é enviado a serviços externos.
- **Pronúncia**: TTS nativo do navegador (`speechSynthesis`, voz `zh-CN`) + áudio de sílabas por tom (`Pinyin & Sons`), com arquivos MP3 hospedados publicamente.
- **Caderno de vocabulário**: busca por hanzi, pinyin ou significado, tags, caixa SRS e status de domínio.
- **Revisão SRS**: flashcards com caixas 1–5 (De novo / Difícil / Fácil) e fila do dia.
- **Modo Exercício**: mascara as palavras já cadastradas no texto; toque no traço revela a palavra.
- **Progresso de leitura**: posição do texto salva automaticamente e barra de progresso na lista.
- **Mobile**: sidebar vira barra de navegação horizontal, popup de seleção vira barra de largura total e os alvos de toque críticos são ampliados em telas touch.

## Dados e backups

Os dados ficam em `shengciben.db` (SQLite) na mesma pasta do binário. Para migrar seu caderno para outro computador, basta copiar `shengciben.db` junto com o binário. O arquivo `data.json.migrated` é o backup do caderno original (legado JSON) gerado durante a migração para SQLite — pode ser mantido como histórico ou removido com segurança.
