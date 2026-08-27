# Migração do Mini Pleco para pacote JSON versionado

## Decisão arquitetural

O Mini Pleco deve deixar de usar o MariaDB como repositório da base lexical distribuída. A fonte **HSK 2.0 original** — com hanzi simplificado e tradicional, pinyin, níveis, sentidos em inglês e metadados — será preservada como JSON imutável. As candidatas lexicais contextuais e a camada editorial PT-BR consolidada também serão distribuídas em JSONs separados.

O MariaDB continuará sendo a fonte de verdade para informações operacionais, privadas ou alteráveis após a implantação: contas, sessões, textos, palavras salvas, SRS, revisões, perfis, relações sociais, fila de cobertura, observações, complementos aprovados, cache e histórico editorial. A base distribuída não será exposta ao cliente; somente o servidor a carregará.

## Estrutura do pacote

Os arquivos devem ficar em um diretório exclusivo do servidor, por exemplo `server/dictionary-data/`, e serem incorporados à build de produção. O navegador não fará download desses arquivos diretamente.

| Arquivo | Conteúdo | Regra de manutenção |
|---|---|---|
| `hsk-2.0-source.json` | 4.991 entradas originais HSK 2.0, incluindo sentidos ingleses, pinyin e nível | Imutável; nunca receber tradução ou edição na aplicação |
| `lexical-candidates.json` | Candidatas contextuais, formas alternativas, etiquetas e sentidos ingleses | Versionado; mantém IDs estáveis de candidata |
| `editorial-pt-br.json` | Glossas PT-BR consolidadas, estado editorial, confiança, proveniência e hash do sentido-fonte | Camada adicional, sem sobrescrever o JSON HSK |
| `manifest.json` | Versão do pacote, contagens esperadas, hashes SHA-256 e versão do resolvedor | Validado ao iniciar a aplicação |

O manifesto deve exigir as contagens de referência: **4.991 entradas HSK 2.0**, **5.596 candidatas** e **5.583 traduções editoriais PT-BR**. Caso qualquer contagem ou hash não corresponda, a inicialização deve falhar de forma explícita, sem servir um dicionário parcial.

## Alteração principal no carregador do dicionário

Na implementação anterior, `server/hskDictionary.ts` montava o índice por meio de quatro consultas: `hskDictionaryEntries`, `hskLexicalCandidates`, `lexicalEditorialTranslations` e `lexicalSupplementEntries`. A migração implementada dividiu o carregamento entre o pacote JSON privado e as tabelas dinâmicas.

1. Um novo módulo, por exemplo `server/lexicalData.ts`, carregará e validará os três JSONs estáticos e o manifesto somente uma vez por processo.
2. `loadHsk2DictionaryIndex()` receberá os itens estáticos normalizados desse módulo e consultará no MariaDB somente os complementos aprovados e, quando necessário, as sobreposições editoriais locais.
3. O índice final continuará usando os mesmos mapas `byId`, `byForm` e `candidatesById`. Portanto, a segmentação por maior correspondência, a pontuação contextual, as regras para `个`, `了`, `上` e `听`, o pinyin por caractere e a resposta da interface manterão o contrato atual.

Em termos práticos, apenas a origem das linhas muda. Em vez de converter resultados SQL com `entryFromRow`, o carregador converterá objetos JSON validados. O resolvedor `resolveHsk2Sentence()` continuará recebendo um `DictionaryIndex`, sem precisar conhecer o local de armazenamento da base.

## Dados que permanecem no MariaDB

| Tabela atual | Papel após a migração | Alteração necessária |
|---|---|---|
| `users`, `texts`, `words`, `reviews`, `userBadges`, `socialConnections`, `textShares`, `pendingCaptures` | Dados de usuários e aprendizagem | Nenhuma mudança lexical |
| `lexicalSentenceCaches` | Cache de tokens por usuário | Preservar; invalidar quando o manifesto ou uma sobreposição mudar |
| `lexicalCoverageQueue`, `lexicalCoverageObservations` | Rastreamento de lacunas detectadas | Preservar integralmente |
| `lexicalSupplementEntries` | Complementos aprovados localmente | Preservar; mesclar ao índice em memória após o pacote JSON |
| `lexicalEditorialRevisionLogs` | Auditoria imutável de revisões | Preservar integralmente, com `candidateId` estável do JSON |
| `lexicalEditorialOverrides` | Sobreposições locais em tempo real da central editorial | Guardar somente diferenças locais sobre a versão distribuída |
| `lexicalEditorialTranslations`, `hskDictionaryEntries`, `hskLexicalCandidates` | Tabelas legadas da exportação inicial | Não usadas pelo aplicativo; remover somente após backup confirmado em cada instalação |

As edições pela central editorial não devem escrever em um JSON no sistema de arquivos de uma aplicação em produção. O comportamento recomendado é salvar uma **sobreposição local** no MariaDB, criar o respectivo registro em `lexicalEditorialRevisionLogs` e atualizar o índice. Em uma manutenção editorial posterior, as sobreposições aprovadas podem ser exportadas, revisadas e incorporadas a uma nova versão de `editorial-pt-br.json`. Assim, o pacote permanece auditável no Git, enquanto a aplicação mantém edições administrativas imediatas e rastreáveis.

## Ajustes por módulo

| Módulo | Mudança prevista | Contrato preservado |
|---|---|---|
| `server/lexicalData.ts` (novo) | Leitura, parse, validação de versão, contagem e hash dos JSONs; normalização dos objetos | Novo módulo interno do servidor |
| `server/hskDictionary.ts` | Trocar consultas das três tabelas estáticas pela leitura do pacote; mesclar suplementos e sobreposições do banco | `DictionaryIndex`, tokens e resolvedor continuam iguais |
| `server/routers/dictionary.ts` | Mudança mínima; continua chamando `loadHsk2DictionaryIndex()` e gravando somente a palavra do usuário em `words` | APIs `segment`, `lookup` e `addToNotebook` não mudam |
| `server/lexicalCoverage.ts` | `search`, `editorialDetail` e `saveEditorial` passam a pesquisar/validar IDs no índice em memória e não diretamente em `hskLexicalCandidates` | Tela `/dictionary-coverage` e permissões admin são preservadas |
| `drizzle/schema.ts` | Manter tabelas dinâmicas; preparar a remoção futura das duas tabelas estáticas após fase de compatibilidade | Nenhum dado de usuário é removido |
| testes do dicionário | Executar os mesmos casos contra o pacote JSON e validar o manifesto | Regras contextuais e pinyin continuam cobertos |

## Cache, versões e rastreabilidade

O valor de `LEXICAL_RESOLVER_VERSION` deverá incorporar a versão do manifesto, por exemplo `contextual-hsk20-v2:2026-09`. Alternativamente, o hash do manifesto pode compor a chave do cache. Isso torna entradas antigas de `lexicalSentenceCaches` naturalmente obsoletas quando o pacote for atualizado.

Todos os `candidateId` existentes precisam ser exportados sem alteração. Registros em `words.dictionarySenseId` e em `lexicalEditorialRevisionLogs.candidateId` continuarão apontando para o mesmo identificador, mesmo depois que a base for lida de JSON. Para suplementos, o identificador `supplement-<id>` continua sendo derivado da tabela local, sem se confundir com candidatas HSK/CC-CEDICT.

## Sequência segura de implementação

1. Exportar as três camadas atuais do banco em JSON e gerar o manifesto com hashes e contagens.
2. Criar testes que comparem cada entrada, candidata e glossa exportada com a base atual.
3. Implementar o carregador JSON e uma flag interna de compatibilidade que compare o índice novo ao índice SQL em ambiente de teste.
4. Adaptar o resolvedor para usar JSON e continuar mesclando somente suplementos e sobreposições dinâmicas do MariaDB.
5. Adaptar a central editorial para buscar no índice e registrar alterações como sobreposições, mantendo o histórico imutável.
6. Executar `npm run check`, `npm test` e `npm run build`, com regressões de segmentação para `上个周末`, `听到这个消息`, `去了`, `这个`, `我喜欢学习中文` e `咖啡馆`.
7. Fazer backup do banco e validar a aplicação em produção. Durante uma versão de transição, manter as tabelas estáticas somente para conferência e rollback.
8. Em uma versão posterior, remover as tabelas legadas `hskDictionaryEntries`, `hskLexicalCandidates` e `lexicalEditorialTranslations` do MariaDB, após backup confirmado. A central editorial continuará usando `lexicalEditorialOverrides`.

## Resultado esperado na VPS

Depois da migração, uma instalação nova exigirá o código que já contém o pacote lexical, o arquivo `.env`, o schema somente das tabelas dinâmicas e o MariaDB para usuários e rastreamento. Não haverá importação inicial de milhares de verbetes por SQL. O Mini Pleco será funcional imediatamente, com a fonte HSK 2.0 em inglês preservada, as glossas PT-BR disponíveis e os complementos locais independentes por instalação.
