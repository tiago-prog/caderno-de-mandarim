# Google OAuth na VPS

## Valores autorizados no Google Cloud

No cliente OAuth 2.0 usado pelo Caderno de Mandarim, a configuração de produção para a VPS deve conter exatamente os valores abaixo.

| Campo no Google Cloud | Valor |
|---|---|
| Origens JavaScript autorizadas | `https://shengciben-pt.duckdns.org` |
| URIs de redirecionamento autorizados | `https://shengciben-pt.duckdns.org/api/auth/google/callback` |

Não inclua caminho na origem JavaScript e não acrescente barra ao fim do callback. O protocolo, domínio e rota precisam corresponder exatamente aos valores acima.

## Variáveis locais da aplicação

O arquivo `.env` fica na raiz da aplicação, ao lado de `package.json` e `dist`. Ele deve permanecer fora do Git. A instalação precisa de `NODE_ENV=production`, `PORT`, `DATABASE_URL`, `JWT_SECRET`, `VITE_APP_ID`, `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` com valores próprios da VPS.

Não defina `OAUTH_SERVER_URL` apontando ao Google ou ao domínio da VPS. O aviso associado a essa variável é do mecanismo legado e não bloqueia o fluxo direto do Google implementado pelo aplicativo.

## Nginx e HTTPS

O certificado TLS deve terminar no domínio público. No bloco de encaminhamento para a aplicação Node, preserve o host e os cabeçalhos de origem, sobretudo `X-Forwarded-Proto`:

```nginx
proxy_set_header Host $host;
proxy_set_header X-Real-IP $remote_addr;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
proxy_set_header X-Forwarded-Proto $scheme;
proxy_pass http://127.0.0.1:3000;
```

O último cabeçalho permite que o aplicativo reconheça a conexão externa HTTPS e envie corretamente o cookie de sessão seguro do Google OAuth.

## Verificação operacional

Depois de qualquer alteração, reinicie o processo com a raiz do projeto como diretório de trabalho e teste o login em janela anônima. A execução direta de produção é:

```bash
NODE_ENV=production node --env-file=.env dist/index.js
```

Se o Google informar `redirect_uri_mismatch`, reveja a URI exata no console do Google. Se o retorno for bem-sucedido, mas a sessão não persistir, confira `X-Forwarded-Proto $scheme` no Nginx. Nunca copie para logs, documentação ou mensagens os valores de `DATABASE_URL`, `JWT_SECRET`, `GOOGLE_CLIENT_SECRET`, o parâmetro OAuth `code` ou o `state`.
