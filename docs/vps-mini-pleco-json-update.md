# Atualização da VPS — Mini Pleco portátil em JSON

## Objetivo

Esta atualização move a base lexical distribuída do Mini Pleco para arquivos privados do servidor. O aplicativo passa a carregar, validar e indexar `server/dictionary-data/hsk-2.0-source.json`, `lexical-candidates.json` e `editorial-pt-br.json` sob demanda. O MariaDB continua responsável pelos dados mutáveis de usuários, palavras, textos, SRS, perfis, fila lexical, complementos, cache, logs e sobreposições editoriais locais.

> A base HSK é estritamente **HSK 2.0**. Os JSONs não são arquivos públicos do navegador e não devem ser movidos para `client/public`.

## Atualização segura

Na raiz do projeto na VPS, após a versão ser enviada ao repositório, execute os comandos abaixo. Eles não exibem nem alteram o conteúdo do arquivo `.env`.

```bash
git pull github main
npm ci
mysql -u caderno_app -p -h localhost caderno_mandarim < drizzle/0020_lexical_editorial_overrides.sql
npm run build
```

Reinicie o processo com o mesmo gerenciador de processos usado na VPS. Quando a execução for direta, o comando de produção é:

```bash
NODE_ENV=production node --env-file=.env dist/index.js
```

Para conferir a presença e a integridade do pacote, sem expor dados de autenticação:

```bash
ls -lh server/dictionary-data/
sha256sum server/dictionary-data/hsk-2.0-source.json \
  server/dictionary-data/lexical-candidates.json \
  server/dictionary-data/editorial-pt-br.json
mysql -u caderno_app -p -h localhost caderno_mandarim \
  -e 'SHOW TABLES LIKE "lexicalEditorialOverrides";'
```

## Comportamento depois da atualização

O leitor e a central editorial deixam de consultar `hskDictionaryEntries`, `hskLexicalCandidates` e `lexicalEditorialTranslations`. Elas podem continuar existindo temporariamente no banco: são tabelas legadas e **não impedem** o novo funcionamento. As revisões feitas pela central criam registros somente em `lexicalEditorialOverrides`, preservando o valor anterior no histórico `lexicalEditorialRevisionLogs`.

Não use `npm run db:push` nesta atualização. O comando pode tentar reconciliar o histórico antigo de migrações e não é necessário para o pacote JSON. A única alteração de banco desta versão é a criação aditiva da tabela `lexicalEditorialOverrides` pelo arquivo `0020`.

## Limpeza posterior, nunca durante a atualização

Depois de validar o leitor, a busca editorial e pelo menos uma correção de glossa em produção, faça um backup do banco. Somente então as três tabelas legadas poderão ser removidas manualmente, em manutenção planejada:

```sql
DROP TABLE hskDictionaryEntries;
DROP TABLE hskLexicalCandidates;
DROP TABLE lexicalEditorialTranslations;
```

Essa remoção é opcional e irreversível sem backup. Ela não deve ser executada até que a atualização esteja validada na VPS e um dump restaurável tenha sido guardado fora do servidor.
