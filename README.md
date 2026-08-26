# Caderno de Mandarim

Aplicação full-stack para estudo de mandarim com vocabulário SRS, textos segmentados, leitor contextual com pinyin e tradução opcionais, captura de palavras, perfil social e Mini Pleco baseado **exclusivamente em HSK 2.0**.

> **Desenvolvido por [Tiago D Neves](https://github.com/tiago-prog).**

## Requisitos

O projeto foi consolidado para **Node.js 22** e **npm 10**. Não requer pnpm.

```bash
node --version
npm --version
```

## Instalação e execução

```bash
npm install
npm run dev
```

Para validar o projeto localmente, execute:

```bash
npm run check
npm test
npm run build
```

Para executar o artefato já compilado:

```bash
npm start
```

## Variáveis de ambiente

O ambiente da aplicação deve fornecer as variáveis de autenticação, banco de dados e serviços gerenciados configuradas pela plataforma. Não crie nem envie arquivos `.env` com segredos para o repositório.

## Estrutura essencial

| Diretório | Responsabilidade |
|---|---|
| `client/` | Interface React e estilos do aplicativo. |
| `server/` | tRPC, regras de domínio, banco e autenticação. |
| `drizzle/` | Schema e histórico de migrações do banco. |
| `shared/` | Tipos e constantes usados por cliente e servidor. |
| `scripts/` | Importadores reexecutáveis de dados linguísticos HSK 2.0. |
| `docs/` | Proveniência das fontes linguísticas preservadas. |

## Dados linguísticos

O Mini Pleco preserva HSK 2.0 como base principal. A tradução em português é uma camada editorial separada e rastreável; ela não substitui os campos originais das fontes linguísticas.

## Licença

MIT. Consulte o arquivo [`LICENSE`](./LICENSE).
