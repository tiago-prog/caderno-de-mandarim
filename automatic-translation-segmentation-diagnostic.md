# Diagnóstico — Divisão automática da tradução em sentenças

**Status:** análise concluída; nenhuma nova alteração funcional foi aplicada nesta etapa.

## Conclusão

A automação é recomendada, mas deve ocorrer com uma regra conservadora: ao salvar uma tradução integral, o sistema identifica as sentenças do chinês e da tradução, compara as quantidades e grava automaticamente os segmentos **somente quando a correspondência for determinística**.

No texto “Teste”, o original possui nove sentenças e a tradução integral também possui nove terminações de sentença. Esse é o caso ideal: a tradução pode ser armazenada como nove segmentos e aparecer abaixo de cada linha no leitor, sem exigir preenchimento manual.

## Fluxo proposto

| Situação no cadastro | Ação automática | Resultado |
|---|---|---|
| Tradução integral, contagens iguais e todos os trechos não vazios | Gerar e salvar `translationSegments` na criação/edição. | Tradução aparece automaticamente sob cada sentença. |
| Tradução integral, contagens diferentes | Não inventar alinhamento; manter `translationSegments` vazio. | Tradução integral continua no painel e como apoio único, sem associação errada. |
| Segmentos detalhados preenchidos pelo usuário e completos | Preservar os segmentos manuais. | A escolha editorial do usuário tem prioridade. |
| Segmentos parciais ou vazios junto com tradução integral | Usar a tradução integral para nova tentativa automática; se falhar, manter fallback integral. | Evita persistir uma mistura incompleta. |
| Texto sem tradução | Não gerar segmentos. | O leitor informa que não há tradução disponível. |

## Onde implementar

A derivação deve ser centralizada no servidor, no mesmo normalizador usado por `text.create` e `text.update`, para que o comportamento seja igual no navegador, no mobile e em futuras integrações. O leitor continuará usando a mesma função de leitura como defesa adicional para registros legados.

O formulário pode oferecer uma confirmação visual curta após salvar, como **“Tradução dividida automaticamente em 9 sentenças”**, sem toast repetitivo durante a leitura. A seção de detalhamento manual continua opcional para traduções em que a pontuação não coincide ou em que o usuário deseja revisar o alinhamento.

## Segurança do alinhamento

A regra não deve dividir por quantidade proporcional, tamanho de caracteres ou índice estimado. Esses métodos podem associar a tradução de uma sentença à frase chinesa errada. A pontuação é um bom primeiro critério porque o texto já é escrito com terminadores, mas o sistema deve considerar `。！？!?` e pontuação final ocidental. Quebras de linha devem ser tratadas como separadores apenas quando não houver pontuação suficiente.

Quando as contagens divergem, a aplicação deve preservar a tradução integral e não mostrar a mesma tradução repetida sob todas as sentenças. O usuário ainda poderá abrir o painel contextual e ler a tradução global. Isso mantém a confiabilidade linguística acima da aparência de alinhamento.

## Compatibilidade

Nenhuma coluna nova é necessária. A mudança apenas passa a preencher automaticamente o campo `translationSegments` que já existe. Textos antigos com segmentos válidos permanecem intactos; textos antigos com `[]` passam a ser derivados durante a leitura e podem ser normalizados na próxima edição, sem migração destrutiva.

## Testes planejados

A implementação deverá cobrir o texto “Teste” com nove segmentos gerados, tradução com contagem divergente permanecendo integral, segmentos manuais preservados, criação e edição idempotentes, preferência de tradução inline visível/oculta, painel contextual e preservação de captura, pinyin e seleção.

## Recomendação final

A melhor experiência é **automática por padrão, conservadora em caso de dúvida e editável quando necessário**. Assim o cadastro volta a ser simples como no original, enquanto o leitor aproveita a tradução por sentença sempre que a estrutura da tradução permitir.

Aguardo sua aprovação para aplicar a normalização automática no servidor, atualizar a mensagem do cadastro e adicionar as regressões correspondentes.
