# Mini Pleco — contrato da base HSK 2.0

## Origem importada

O MVP usa exclusivamente o pacote fornecido em `mini-pleco-hsk-2.0-pt-br(1).zip`, processado em 26 de agosto de 2026. A importação validou 4.991 entradas, distribuídas entre os níveis HSK 1–6, todas com `hsk.version = "2.0"`. Não há suporte ou combinação com HSK 3.0 nesta versão.

## Preservação de dados

O pacote privado do servidor mantém a entrada de referência em `server/dictionary-data/hsk-2.0-source.json`, preservando `id`, `simplified`, `traditional`, `pinyin`, `pinyin_numbered`, `meanings_en`, classificação HSK e a proveniência original. A camada adicional em português continua separada em `ptBrLayer`, contendo `meanings_pt_br`, classe gramatical em português e metadados de tradução, sem alterar a fonte HSK 2.0.

## Aviso editorial e atribuição

As traduções em português são automáticas e podem estar marcadas para revisão editorial. A interface apresenta essa condição quando a entrada exige revisão e mantém as definições inglesas originais como referência secundária. A documentação fornecida identifica `Complete HSK Vocabulary` e `MDBG / CC-CEDICT` como fontes upstream; uma página pública de atribuições permanece recomendada antes de eventual uso comercial.

## Registros pessoais

Uma palavra adicionada ao caderno conserva `dictionaryEntryId`, nível e versão HSK, texto de origem, título do texto e sentença de origem. O registro pessoal é separado da referência compartilhada e entra na mesma agenda SRS das demais palavras, protegido contra duplicidade por usuário e hanzi.
