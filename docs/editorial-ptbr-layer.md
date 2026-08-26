# Camada editorial própria de português

As traduções em português do Mini Pleco são tratadas como uma camada independente por sentido lexical. A tabela `lexicalEditorialTranslations` guarda as glossas em PT-BR, seu status editorial, a proveniência e o hash da definição de origem. Ela não altera os campos HSK 2.0, as definições inglesas nem os dados complementares de CC-CEDICT.

| Prioridade | Origem exibida | Uso |
|---|---|---|
| 1 | Tradução editorial PT-BR | Glossa do cartão, painel e cadastro no caderno |
| 2 | Camada PT-BR original HSK 2.0 | Entrada HSK que já possui português |
| 3 | Referência inglesa original | Fallback explícito quando não há PT-BR seguro |

As traduções geradas são marcadas como `draft` e preservam o modelo, a confiança e o hash dos sentidos usados. Traduções reaproveitadas da própria referência HSK ficam rastreadas como correspondência exata ou fallback por mesma forma e pinyin. A revisão humana pode promover um rascunho para `reviewed` sem alterar nenhuma fonte lexical original.

O gerador em `scripts/generate-editorial-translations.mjs` aceita apenas candidatas sem PT-BR, valida a resposta estruturada e separa o conteúdo enviado ao modelo da definição original persistida. Para sentidos sensíveis, o conteúdo enviado ao modelo é reduzido a uma marca editorial neutra, enquanto a referência inglesa original permanece inalterada no banco.
