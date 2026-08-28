# Atualização da VPS — Mini Pleco portátil em JSON

## Objetivo

Esta atualização move a base lexical distribuída do Mini Pleco para arquivos privados do servidor. O aplicativo passa a carregar, validar e indexar sob demanda a **Base Curada do Caderno de Mandarim**, em `server/dictionary-data/curated-v1/`. O MariaDB continua responsável pelos dados mutáveis de usuários, palavras, textos, SRS, perfis, fila lexical, complementos, cache, logs e sobreposições editoriais locais.

> A Base Curada cobre os níveis pedagógicos 1 a 5, partículas, classificadores, compostos e exemplos. Ela substitui o pacote HSK 2.0 como fonte ativa; os JSONs não são arquivos públicos do navegador e não devem ser movidos para `client/public`.

## Atualização segura

Na raiz do projeto na VPS, após a versão ser enviada ao repositório, execute os comandos abaixo. Eles não exibem nem alteram o conteúdo do arquivo `.env`.

```bash
git pull github main
npm ci
npm run build
```

Reinicie o processo com o mesmo gerenciador de processos usado na VPS. Quando a execução for direta, o comando de produção é:

```bash
NODE_ENV=production node --env-file=.env dist/index.js
```

Para conferir a presença e a integridade do pacote, sem expor dados de autenticação:

```bash
ls -lh server/dictionary-data/curated-v1/
sha256sum server/dictionary-data/curated-v1/curated-source.json \
  server/dictionary-data/curated-v1/curated-candidates.json \
  server/dictionary-data/curated-v1/curated-editorial-pt-br.json \
  server/dictionary-data/curated-v1/legacy-candidate-aliases.json
mysql -u caderno_app -p -h localhost caderno_mandarim \
  -e 'SHOW TABLES LIKE "lexicalEditorialOverrides";'
```

## Comportamento depois da atualização

O leitor e a central editorial usam a Base Curada privada do servidor e deixam de consultar `hskDictionaryEntries`, `hskLexicalCandidates` e `lexicalEditorialTranslations`. Essas tabelas podem continuar existindo temporariamente no banco: são legadas e **não impedem** o novo funcionamento. As revisões feitas pela central criam registros somente em `lexicalEditorialOverrides`, preservando o valor anterior no histórico `lexicalEditorialRevisionLogs` e usando o mapa de IDs legados quando necessário.

Não use `npm run db:push` nesta atualização. O comando pode tentar reconciliar o histórico antigo de migrações e não é necessário para o pacote JSON. Esta versão não exige nova alteração de schema; confirme apenas que a tabela `lexicalEditorialOverrides`, introduzida anteriormente pelo arquivo `0020`, já existe.

## Limpeza posterior, nunca durante a atualização

Depois de validar o leitor, a busca editorial e pelo menos uma correção de glossa em produção, faça um backup do banco. Somente então as três tabelas legadas poderão ser removidas manualmente, em manutenção planejada:

```sql
DROP TABLE hskDictionaryEntries;
DROP TABLE hskLexicalCandidates;
DROP TABLE lexicalEditorialTranslations;
```

Essa remoção é opcional e irreversível sem backup. Ela não deve ser executada até que a atualização esteja validada na VPS e um dump restaurável tenha sido guardado fora do servidor.
