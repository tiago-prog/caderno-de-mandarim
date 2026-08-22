# Diagnóstico — Cadastro simplificado de texto e tradução

**Status:** análise concluída; nenhuma alteração funcional foi aplicada nesta etapa.

## Objetivo

Reduzir o esforço para adicionar uma leitura. O estudante deve poder informar apenas **título**, **texto em chinês**, **pinyin opcional** e **uma tradução integral em português**, sem ser obrigado a preparar uma tradução para cada sentença. O leitor continuará dividindo o original chinês em sentenças para captura, pinyin e contexto de vocabulário.

> A segmentação do original serve à experiência de leitura. Ela não precisa obrigar o estudante a realizar uma tarefa editorial de alinhamento de traduções.

## Estado atual mapeado

| Área | Estado atual | Consequência |
|---|---|---|
| Formulário | O estado do formulário contém apenas `translationSegments`; é preciso acionar **Preparar sentenças** e preencher cada bloco. | O cadastro de um texto longo cresce proporcionalmente à quantidade de sentenças. |
| Persistência | A tabela já possui `translation` para o texto integral e `translationSegments` para o alinhamento opcional. | Não é necessário alterar schema nem migrar colunas. |
| API | Criação e edição já aceitam os dois campos. | A simplificação é sobretudo de interface e de regra de envio. |
| Leitor | O original é sempre dividido em sentenças. Traduções inline só são usadas quando os segmentos têm a mesma quantidade de linhas. | Hoje uma tradução integral sem segmentos deixa o leitor sem uma rota de tradução útil por sentença. |
| Textos existentes | Textos com segmentos corretos já preservam alinhamento no leitor. | Não devem ser convertidos, achatados ou perder detalhes. |

## Alternativas avaliadas

| Alternativa | Vantagem | Limitação | Decisão |
|---|---|---|---|
| Manter segmentos obrigatórios | Tradução alinhada sempre que preenchida. | Exige trabalho excessivo e desestimula cadastrar novas leituras. | Não recomendada. |
| Usar apenas tradução integral | Cadastro muito rápido. | Não existe tradução específica para a sentença ativa. | Insuficiente para textos já detalhados. |
| **Tradução integral padrão + segmentos opcionais** | Cadastro rápido e ainda permite precisão quando desejada. | Exige uma regra clara de fallback no leitor. | **Recomendada.** |

## Proposta recomendada

O formulário principal passará a ter um único campo **“Tradução do texto”**, abaixo do original e do pinyin. Esse campo aceita uma tradução integral, como no fluxo original. A área de segmentos passa a ser um refinamento opcional, dentro de uma seção expansível chamada **“Detalhar tradução por sentença (opcional)”**.

| Entrada do estudante | Dado salvo | Resultado no leitor |
|---|---|---|
| Só tradução integral | `translation` preenchida; `translationSegments` vazios. | O texto mantém sentenças chinesas; a tradução integral aparece como apoio do texto, sem fingir alinhamento por linha. |
| Tradução integral + segmentos completos | Ambos preenchidos. | O leitor mantém a tradução precisa abaixo de cada sentença e no painel contextual. |
| Segmentos parciais | Tradução integral mantida; segmentos incompletos não são usados como alinhamento. | O leitor usa a tradução integral, evitando associar uma frase à sentença errada. |
| Texto existente com segmentos | Dados preservados. | Comportamento atual por sentença permanece inalterado. |

## Comportamento do leitor proposto

O original em chinês continuará a ser segmentado normalmente. Isso preserva captura por intervalo, pinyin por caractere, áudio por sentença, palavra contextual e a linha ativa. A decisão muda apenas a fonte da tradução:

| Disponibilidade de dados | Tradução inline | Painel **Tradução** |
|---|---|---|
| Segmentos completos e alinhados | Mostra a tradução de cada sentença, respeitando a preferência atual de exibir/ocultar traduções inline. | Mostra a tradução da sentença ativa. |
| Apenas tradução integral | Não repete a mesma tradução em cada sentença. | Mostra **“Tradução do texto”** com o conteúdo integral. |
| Sem tradução | Não mostra fallback enganoso. | Informa de forma discreta que o texto ainda não possui tradução. |

No documento, a tradução integral pode aparecer uma única vez após o bloco de sentenças, em uma caixa de apoio discreta. Ela respeitará a preferência já aprovada **Tradução visível/oculta**: quando a preferência estiver em ocultar, o texto integral continua acessível no painel, mas não interrompe a leitura no documento.

## Compatibilidade e segurança de dados

Não é necessária migração de banco. O campo `translation` já existe, aceita até 30.000 caracteres e é separado de `translationSegments`. A implementação não deve gerar segmentos automaticamente a partir da tradução integral, pois pontuação e ordem podem não corresponder ao chinês; isso produziria uma associação semanticamente incorreta.

O modo de edição deve carregar os dois campos independentemente. Textos já segmentados permanecem detalhados. Para um texto antigo com tradução integral e sem segmentos válidos, o formulário mostrará a tradução integral e oferecerá o detalhamento somente se o estudante quiser refiná-lo.

## Interface e acessibilidade

O formulário continua portalizado e rolável no mobile. A seção opcional será recolhida por padrão quando o texto não tiver segmentos, evitando uma lista longa de campos. Quando expandida, haverá um botão **“Preparar sentenças”** que cria os campos vazios a partir do original chinês, sem sobrescrever segmentos existentes sem confirmação.

O painel contextual deve diferenciar explicitamente **“Tradução da sentença”** de **“Tradução do texto”**. Assim, o usuário entende se está consultando uma correspondência precisa ou o significado global da leitura.

## Regressões a validar após aprovação

| Cenário | Resultado esperado |
|---|---|
| Criar com tradução integral apenas | Salva sem preparar segmentos e exibe apoio integral corretamente. |
| Criar com segmentos completos | Mantém tradução por sentença atual. |
| Editar texto segmentado | Preserva todos os segmentos e a tradução integral. |
| Editar texto integral | Não exige detalhamento nem apaga a tradução. |
| Preferência de tradução oculta | Remove apoio inline e mantém consulta pelo painel. |
| Captura, pinyin e seleção | Continuam guiados apenas pelas sentenças chinesas. |
| Mobile | Formulário continua rolável e a seção opcional não cria conflito de scroll. |

## Decisão solicitada

Se você aprovar, implementarei o fluxo **tradução integral como padrão + detalhamento por sentença opcional**. Ele recupera a simplicidade do cadastro original sem perder o alinhamento refinado já disponível para quem desejar usá-lo.
