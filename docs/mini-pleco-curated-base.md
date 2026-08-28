# Base Curada do Caderno de Mandarim

## Fonte ativa do Mini Pleco

A partir da versão `curated-v1.1.0`, o Mini Pleco utiliza a **Base Curada do Caderno de Mandarim** como sua fonte lexical ativa. Ela substitui a base massiva HSK 2.0 no índice de pesquisa, segmentação contextual, painel do dicionário e inclusão de palavras no caderno.

O pacote é privado do servidor em `server/dictionary-data/curated-v1/`. Ele não é publicado no diretório estático do cliente e é validado na inicialização antes de ficar disponível para o leitor.

| Camada | Arquivo | Registros |
|---|---|---:|
| Fonte lexical curada | `curated-source.json` | 1.011 |
| Candidatas de segmentação | `curated-candidates.json` | 1.011 |
| Glossas editoriais PT-BR | `curated-editorial-pt-br.json` | 1.011 |
| Mapa de compatibilidade legado | `legacy-candidate-aliases.json` | 938 |

O escopo pedagógico compreende os níveis 1 a 5, com partículas, classificadores, compostos e exemplos incorporados à fonte curada. O manifesto declara a proveniência como curadoria educacional interna do Caderno de Mandarim, além de contagens, tamanhos e hashes SHA-256 de cada artefato.

## Contrato e integridade

O manifesto `manifest.json` deve acompanhar cada alteração da base. O carregador exige que as contagens declaradas sejam atendidas, que os hashes coincidam e que cada candidata tenha uma entrada lexical e uma glossa PT-BR correspondentes. Um pacote inválido não é ativado silenciosamente.

O identificador de candidata é a chave estável para a segmentação, o histórico editorial e a origem da palavra salva. O mapa `legacy-candidate-aliases.json` associa candidatas da base antiga às formas equivalentes da Base Curada, preservando sobreposições editoriais já criadas pela administração.

## Dados que continuam no MariaDB

Usuários, textos, palavras salvas, agenda SRS, revisões, perfis, conexões, complementos aprovados, fila de cobertura, cache de sentenças e logs editoriais continuam no banco. A base curada e suas glossas distribuídas ficam em JSON versionado.

Sobreposições locais de glossas PT-BR continuam em `lexicalEditorialOverrides`. Ao resolver uma candidata da Base Curada, o servidor procura primeiro uma sobreposição com o ID ativo e, depois, um ID legado mapeado. Assim, mudanças administrativas existentes não são descartadas durante a transição.

## Rollback

O pacote HSK 2.0 anterior permanece no repositório apenas para recuperação temporária. Para um rollback explícito, defina `LEXICAL_DATA_DIR=server/dictionary-data/hsk20` no ambiente e reinicie o servidor. Não apague o pacote anterior ou as tabelas legadas antes de uma janela de validação e de um backup confirmado.

## Atualização de uma nova versão curada

1. Trabalhe em uma cópia da base e preserve os IDs das entradas que não mudaram semanticamente.
2. Gere `curated-source.json`, `curated-candidates.json`, `curated-editorial-pt-br.json`, `legacy-candidate-aliases.json` e `manifest.json` juntos.
3. Recalcule as contagens, os tamanhos e os hashes no manifesto.
4. Execute `node scripts/prepare-curated-lexicon.mjs <diretório-da-fonte>` para normalizar e validar o pacote derivado antes de substituí-lo.
5. Execute `npm run check`, `npm test` e `npm run build` antes de publicar.

> A Base Curada é a referência operacional do Mini Pleco. Níveis HSK são metadados pedagógicos do pacote; não devem ser apresentados como a antiga fonte HSK 2.0 nem misturados com ela.
