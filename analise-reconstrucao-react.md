# Análise para reconstrução completa em React

## Conclusão executiva

> **O projeto pode ser reconstruído integralmente em React de forma funcional.** A análise confirma que a lógica de domínio já está suficientemente explícita no front-end JavaScript e no back-end Go para permitir uma migração controlada, sem depender do HTML legado como base de evolução.

O material recebido contém três camadas separáveis: um front-end estático legado, fontes Sass estruturadas e uma API Go com SQLite e Google OAuth. A solução recomendada não é transportar o HTML atual para React. É reconstruir a interface em React/TypeScript por domínio, mantendo inicialmente os contratos REST atuais e, em paralelo, migrando a persistência, autenticação e dados históricos de maneira verificável.

| Área | Estado atual | Conclusão para a reconstrução |
|---|---|---|
| Interface | HTML estático com JavaScript orientado a controllers/views | Deve ser reimplementada em componentes React e estado tipado. |
| Estilo | Sass organizado por domínio, além de CSS compilado | Pode ser aproveitado como referência visual, mas não como arquitetura final. |
| API | Go, SQLite, sessões HMAC e Google OAuth | A lógica está clara e pode ser preservada temporariamente ou reimplementada em uma API React/full-stack. |
| Dados | Coleções JSON por usuário dentro de SQLite | São migráveis sem perda, desde que os objetos sejam validados e preservados. |
| Leitor | Seleção por `ruby`, pinyin, captura, SRS, TTS e tradução | É viável em React; deve ser desenvolvido como módulo independente e testado separadamente. |

## 1. Inventário do projeto recebido

Foram recebidos `package.json`, `package-lock.json`, `static.zip`, `src.zip` e `api.zip`. O `package.json` do projeto legado contém apenas Sass como dependência de desenvolvimento; portanto, não há uma base React existente para reaproveitar. A interface entregue hoje é estática e organizada em arquivos JavaScript globais, enquanto o `src.zip` contém principalmente a fonte Sass e o `static.zip` contém os HTML, CSS e JavaScript servidos pelo aplicativo.[1]

O backend está em Go e utiliza SQLite com driver `modernc.org/sqlite`, OAuth 2.0 do Google e carregamento de variáveis por `godotenv`.[2] Isso significa que há uma separação prática entre a camada de aparência e a camada de domínio: a reescrita do front-end não precisa inventar regras de negócio, pois elas já podem ser recuperadas dos controllers e da API atual.

## 2. Funcionalidades que precisam existir no novo aplicativo

O novo React deve cobrir o produto inteiro, não apenas o leitor. A navegação atual contém Início, Palavras, Textos e Revisão; há ainda avatar, logout, modais de cadastro, pendências e leitura detalhada.[3]

| Módulo | Capacidades observadas | Recomendação na versão React |
|---|---|---|
| Autenticação | Login Google, callback OAuth, cookie de sessão e endpoint `/api/me` | Manter login por sessão no início; depois decidir se preserva OAuth Google ou adota o provedor de autenticação do novo ambiente. |
| Dashboard | Sequência de revisões, streak, estatísticas, distribuição SRS e itens recentes | Criar páginas e hooks próprios para estatísticas, com cache/invalidação após revisões. |
| Vocabulário | Busca, filtros por tag, paginação, cadastro, edição, exclusão e pendências | Modelar `Word` de forma tipada; usar mutações individuais, não sincronização integral como fluxo padrão. |
| Textos | Listagem, busca, cadastro, edição, tags, pinyin e tradução | Modelar `Text` e validar alinhamento entre original, pinyin e tradução. |
| Leitor | Ruby, pinyin, captura de intervalo, marcar, cadastrar, copiar, TTS, painel móvel, progresso lexical e status | Construir como módulo isolado com tokens por caractere/sentença e testes específicos de seleção. |
| Revisão | Fila diária, flashcards e SRS por caixas 1–5 | Separar o motor SRS em funções puras testáveis. |
| Migração | Importação de dados JSON legados para SQLite | Criar uma rotina de importação validada e idempotente para a nova base. |

## 3. Contratos e dados existentes

A API já usa um conjunto claro de endpoints. `GET /api/words`, `/api/texts` e `/api/pending` retorna coleções por usuário; `POST` cria um item individual; `PATCH` atualiza campos sem mudar o ID; e `DELETE` remove um item. `POST /api/review` atualiza uma palavra e as estatísticas SRS. Há também endpoints para estatísticas, streak, primeira execução e autenticação.[4]

| Recurso | Campos centrais preservados | Observações de migração |
|---|---|---|
| Palavra | `id`, `hanzi`, `pinyin`, `meaning`, `tags`, `notes`, `box`, `nextReview`, `lastReviewedAt` | `box` e datas são fundamentais para não perder a agenda SRS. |
| Texto | `id`, `title`, `original`, `pinyin`, `translation`, `tags`, `readingStatus`, `startedAt`, `lastOpenedAt`, `completedAt` | Deve manter os campos de leitura, mesmo que a nova UI os apresente de modo diferente. |
| Pendente | `id`, `hanzi`, `pinyin`, `example`, `textId`, `textTitle`, `createdAt` | Deve preservar a origem da captura e o contexto de frase. |
| Usuário | e-mail, nome, avatar, streak e contadores de revisão | A identidade do usuário precisa permanecer associada aos registros migrados. |

O banco atual armazena cada item de palavras, textos e pendências como JSON por usuário no SQLite; não há tabelas normalizadas para tags, sentenças ou pinyin.[5] Para o primeiro lançamento React, a estrutura pode ser preservada para reduzir risco. Em uma segunda etapa, é possível normalizar os dados internamente sem mudar o contrato externo de imediato.

## 4. Avaliação do leitor

O leitor atual já especifica a interação central. O `ReaderController` controla seleção de hanzi por dois toques/cliques, modo captura, popup no desktop, bottom sheet no mobile, pinyin, tamanhos tipográficos, TTS, copiar, marcar pendência e cadastro rápido. A `ReaderView` renderiza cada caractere como `ruby.ruby-char`, cria o progresso lexical a partir das caixas SRS e sincroniza sentenças entre original e tradução.[6] [7]

A reconstrução React deve trocar a manipulação imperativa do DOM por um modelo de estado explícito, sem mudar a experiência: seleção deve continuar sendo uma faixa de caracteres; o pinyin deve ficar acima do hanzi dentro da mesma unidade de quebra; e o progresso deve ser calculado por cobertura lexical, não por parágrafos lidos.

## 5. Arquitetura recomendada

### Opção recomendada: reconstrução full-stack compatível

A recomendação é criar um aplicativo React/TypeScript com uma API compatível. Durante a primeira migração, os endpoints e os objetos devem manter os nomes já usados pelo produto. Isso permite validar todas as telas e preservar a possibilidade de importar o SQLite histórico sem interromper a operação.

> A melhor primeira meta é **compatibilidade funcional**. Modernização de schema, troca de autenticação e mudanças de regra de negócio devem acontecer depois que os fluxos existentes estiverem validados no novo aplicativo.

| Camada | Implementação sugerida | Motivo |
|---|---|---|
| Front-end | React + TypeScript, rotas, componentes por domínio e estado local para leitor/revisão | Substitui controllers globais por código testável e modular. |
| API | Camada server-side com os endpoints atuais como contrato inicial | Evita reescrever a interface e o backend ao mesmo tempo sem referência estável. |
| Banco | Importador do SQLite legado para o banco do novo projeto | Permite preservar usuários, palavras, textos e SRS. |
| Autenticação | Manter Google OAuth inicialmente ou migrar apenas com confirmação das credenciais e domínio | O backend atual usa callback fixo de localhost e sessão HMAC; isso precisa ser deliberadamente adaptado. |
| Pinyin/TTS | `pinyin-pro` no cliente e `speechSynthesis` | São dependências já validadas pelo produto atual. |
| Estilo | Reaproveitar a direção editorial, tokens e SCSS como referência | Mantém a identidade validada sem herdar o acoplamento estrutural do HTML antigo. |

## 6. Riscos e decisões que precisam de confirmação

O ponto mais sensível é a autenticação. O servidor Go define uma URL de callback fixa em `http://localhost:3000/api/auth/google/callback` e depende de `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` e `SESSION_SECRET`.[8] Uma nova versão temporária pode reproduzir a interface e os dados de demonstração, mas o login real só deve ser conectado quando houver uma estratégia explícita para credenciais, domínio de callback e migração de usuários.

Também é necessário decidir o tratamento do banco SQLite recebido. O arquivo contém dados reais e não deve ser inserido diretamente em uma nova base sem uma rotina de leitura, validação, deduplicação e relatório de migração. A reconstrução deve trabalhar em cópia e manter o banco original como backup imutável.

## 7. Próximo plano de execução

A reconstrução pode começar assim que você confirmar que devemos seguir com esta arquitetura. A primeira implementação criará o esqueleto React e os modelos tipados, depois as páginas de autenticação, dashboard, vocabulário, textos e revisão. Em seguida, o leitor será conectado aos contratos reais e aos dados migrados. Por último, serão feitos testes de autenticação, importação, SRS, seleção de hanzi, responsividade e persistência.

## Referências locais

[1]: `rebuild-input/package.json`, `rebuild-input/static/static/`, `rebuild-input/src/src/` — dependências e estrutura do front-end legado.

[2]: `rebuild-input/api/api/go.mod` — dependências Go do backend.

[3]: `rebuild-input/static/static/index.html` — telas, modais e bootstrap do aplicativo legado.

[4]: `rebuild-input/api/api/main.go` — rotas REST, revisão, estatísticas e arquivos estáticos.

[5]: `rebuild-input/api/api/database.go` — schema SQLite, persistência por usuário e objetos JSON.

[6]: `rebuild-input/static/static/js/controllers/ReaderController.js` — captura, seleção e painel responsivo.

[7]: `rebuild-input/static/static/js/views/ReaderView.js` — ruby, pinyin, progresso lexical e tradução.

[8]: `rebuild-input/api/api/auth.go` — Google OAuth, cookie de sessão e variáveis de ambiente.
