# Camada editorial própria de português

As traduções em português do Mini Pleco são tratadas como uma camada independente por sentido lexical. A versão distribuída fica em `server/dictionary-data/editorial-pt-br.json`, com status editorial, proveniência e hash da definição de origem. Ela não altera os campos HSK 2.0, as definições inglesas nem os dados complementares de CC-CEDICT. A tabela `lexicalEditorialOverrides` armazena apenas correções locais feitas por administradores após a implantação.

| Prioridade | Origem exibida | Uso |
|---|---|---|
| 1 | Tradução editorial PT-BR | Glossa do cartão, painel e cadastro no caderno |
| 2 | Camada PT-BR original HSK 2.0 | Entrada HSK que já possui português |
| 3 | Referência inglesa original | Fallback explícito quando não há PT-BR seguro |

As traduções geradas são marcadas como `draft` e preservam o modelo, a confiança e o hash dos sentidos usados. Traduções reaproveitadas da própria referência HSK ficam rastreadas como correspondência exata ou fallback por mesma forma e pinyin. A revisão humana pode promover um rascunho para `reviewed` sem alterar nenhuma fonte lexical original.

O gerador em `scripts/generate-editorial-translations.mjs` aceita apenas candidatas sem PT-BR, valida a resposta estruturada e separa o conteúdo enviado ao modelo da definição original persistida. Para sentidos sensíveis, o conteúdo enviado ao modelo é reduzido a uma marca editorial neutra, enquanto a referência inglesa original permanece inalterada no banco.

## Central editorial administrativa

A rota administrativa `/dictionary-coverage` reúne três fluxos protegidos por papel `admin`: a fila de cobertura, a busca de hanzi e a criação de complementos. A busca localiza candidatas HSK 2.0 e complementos pelo simplificado, tradicional ou pinyin. As definições inglesas, níveis HSK e dados-fonte aparecem apenas para consulta; o formulário altera exclusivamente uma sobreposição PT-BR em `lexicalEditorialOverrides` e registra o antes/depois em `lexicalEditorialRevisionLogs`.

Cada criação ou edição gera uma linha imutável em `lexicalEditorialRevisionLogs`, com valores anteriores e posteriores, estado, confiança, proveniência, notas, responsável e data. Uma alteração manual pode promover um item de `draft` para `reviewed`, mas nenhuma rotina automatizada promove esse estado. Complementos criados pela fila ou manualmente continuam em `lexicalSupplementEntries`, sem nível HSK e com fonte/referência obrigatórias.

## Compostos sugeridos em leituras

Além de tokens chineses realmente sem entrada, a cobertura observa pares de caracteres contíguos que o resolvedor reconheceu somente de forma isolada. A rotina propõe combinações de dois caracteres e extensões com `儿`, ignora pronomes no início e partículas no fim e evita sugestões sobrepostas de sufixo quando o composto maior já foi identificado. A proposta é agregada sem frase bruta, deduplicada por usuário, texto e hash de sentença e classificada como `compound`; ela nunca é incluída no índice sem aprovação explícita do administrador.
