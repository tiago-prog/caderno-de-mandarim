# Arquitetura de reconstrução do leitor

## Objetivo

Reconstruir a interface do leitor sem alterar os contratos já consolidados de dados, revisão, pinyin, captura, tradução segmentada, preferências e conclusão de texto. A mudança é de **arquitetura de interface**, não de modelo de dados.

## Contratos preservados

| Contrato | Fonte atual | Destino na reconstrução |
|---|---|---|
| Texto, sentenças e traduções segmentadas | `learning.bootstrap`, `LearningText`, `sentenceSplit` | Seletores de leitura e painel contextual |
| Vocabulário e estados SRS | `LearningWord`, `wordStatus`, `boxLabel` | Mapa lexical e lista contextual por sentença |
| Captura pendente | `learning.pending.create` | Ação `Marcar` da superfície de seleção |
| Cadastro imediato | `learning.word.create` | Modal de cadastro preservando o trecho selecionado |
| Preferências de pinyin e tamanho | `learning.preferences` | Painel de ajustes |
| Progresso e conclusão | `text.touch`, `text.setCompletion` | Cabeçalho, rodapé e painel de progresso |

## Componentes propostos

| Componente | Responsabilidade | Observação |
|---|---|---|
| `ReaderWorkspace` | Monta barras, coluna de leitura e painel desktop | Sem camadas fixas próprias |
| `ReaderDocument` | Renderiza sentenças, ruby/pinyin, áudio e contexto ativo | Único scroller da leitura no desktop |
| `ReaderContextPanel` | Tradução, palavras do contexto, progresso e ajustes | Painel fixo no grid desktop, sheet no mobile |
| `ReaderViewportLayers` | Renderiza painel móvel, seleção e cadastro em portal | Único local de modais/sheets da viewport |
| `useReaderMachine` | Controla captura, âncora, seleção, painel e cadastro | Substitui estados independentes concorrentes |

## Estado de superfície

O leitor terá um único estado para superfícies de viewport:

```ts
type ReaderSurface =
  | { kind: "none" }
  | { kind: "panel"; tab: "translation" | "progress" | "settings" }
  | { kind: "selection"; range: SelectionRange }
  | { kind: "register"; range: SelectionRange };
```

O modo de captura é separado, mas sempre fecha a superfície antes de abrir outra. Assim, painel, seleção e formulário não podem coexistir por acidente.

## Regras de viewport

1. Todas as superfícies móveis são renderizadas por portal fora de `.learning-main`.
2. Nenhum overlay usa `position: fixed` dentro de um ancestral animado ou rolável.
3. Desktop usa painel no grid. Mobile usa bottom sheet por portal.
4. Ações de captura usam bottom sheet por portal, permanecem fixas e preservam o gesto de arrastar.
5. A área de texto nunca recebe uma camada modal como descendente.

## Estratégia de CSS

Os novos seletores usam o prefixo `reader-next-` enquanto a migração está em curso. Depois da validação, as regras antigas do leitor são removidas em bloco, em vez de receber mais sobrescritas. A escala de camadas ficará limitada ao portal: overlay < sheet < diálogo.

## Sequência de implementação

1. Criar o reducer/máquina de estados e as superfícies por portal.
2. Migrar o layout e o documento para componentes de leitura isolados.
3. Migrar o painel contextual e as ações de captura.
4. Migrar ajustes, conclusão, acessibilidade e drag da selection sheet.
5. Remover o CSS/JSX legado, executar testes e validar os três viewports.
