# Script de desenvolvimento — sobe o servidor localmente.
# As credenciais são carregadas automaticamente do ficheiro .env na raiz do projeto.
# Execute com:  .\dev.ps1

Write-Host "Subindo servidor..." -ForegroundColor Cyan
$env:STATIC_DIR = "../static"
go run .
