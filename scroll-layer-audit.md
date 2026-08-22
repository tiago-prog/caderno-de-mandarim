# Auditoria profunda de scroll, sheets e modais

## Escopo e método

Esta análise cobre o aplicativo principal, o leitor, os formulários de **Palavras** e **Textos**, as sheets portalizadas do leitor e o painel de conta recém-criado. O objetivo é identificar por que a página de fundo, um modal e uma sheet podem responder à mesma rolagem no mobile. **Nenhuma correção funcional foi aplicada nesta auditoria.**

O diagnóstico combina a leitura dos contratos de layout e camadas, a inspeção das superfícies disponíveis e a validação visual dos três breakpoints principais. Interações abertas em dispositivos reais — especialmente Safari iOS com teclado — permanecem uma etapa obrigatória do plano de correção.

## Inventário de superfícies

| Superfície | Tecnologia atual | Proprietário de scroll esperado | Risco identificado |
|---|---|---|---|
| Páginas principais | Documento / `body` | Página inteira | A navegação móvel é fixa e a página não possui contrato global de lock. |
| Formulário de Palavra | `div.modal-backdrop` manual | `.form-modal` | Alto: backdrop não tem lock de body, `overflow` próprio ou semântica de diálogo. |
| Formulário de Texto | `div.modal-backdrop` manual | `.form-modal.text-form` | Crítico: conteúdo pode ficar muito alto; usa `90vh`, enquanto o backdrop não contém overscroll. |
| Conta | `Sheet` do Radix | Conteúdo do drawer, quando necessário | Médio/alto: em mobile a sheet usa a pilha padrão `z-50`, abaixo da navegação móvel `z-60`. |
| Confirmação de logout | `AlertDialog` do Radix | Sem rolagem prevista | Médio: conteúdo foi elevado, mas o overlay padrão continua na faixa base. |
| Painel do leitor móvel | `Sheet` portalizada | `.reader-next-context-scroll` | Médio: possui scroller interno e contenção, mas precisa contrato explícito com a página móvel. |
| Sheet de seleção do leitor | `Sheet` portalizada + drag | Não deveria rolar, salvo conteúdo futuro | Médio: existem estilos legados e novos com nomes próximos e contratos diferentes. |
| Documento do leitor desktop | Coluna interna | `.reader-next-document-scroll` | Médio: a raiz usa `min-height`, não altura travada; a contenção depende do conteúdo. |
| Documento do leitor mobile | Documento inteiro | `body` | Deliberado, mas deve ser bloqueado quando uma sheet está ativa. |

## Achados prioritários

### 1. Formulários manuais não possuem um contrato completo de overlay

Os formulários de Palavra e Texto são renderizados como `div.modal-backdrop` com um `form.form-modal`. O backdrop é `position: fixed` e fica acima da navegação, porém não declara `overflow`, `overscroll-behavior`, `touch-action` ou um mecanismo explícito de bloqueio da rolagem do documento. O formulário usa `max-height: min(90vh, 800px)` e `overflow:auto`, mas não usa `dvh`.

Em telas de toque, isso permite que um gesto chegue ao limite da rolagem interna e seja encadeado para o documento que está atrás. Para o formulário de Texto, que contém várias traduções por sentença, o risco é maior: o próprio formulário pode ser longo e o teclado reduz a viewport visual, sem que `90vh` reflita essa redução corretamente.

### 2. Há três sistemas de camadas em paralelo

O aplicativo contém uma pilha legada do leitor com tokens entre `60` e `100`, componentes Radix com `z-50` e superfícies manuais com valores próprios, como o backdrop em `z-80` e a navegação móvel em `z-60`. Não há uma escala semântica única.

O caso mais importante é o painel de conta mobile: a navegação inferior está em `z-60`, enquanto a sheet e seu overlay usam a faixa padrão `z-50`. Mesmo que o conteúdo do painel pareça abrir, a navegação pode permanecer visualmente acima do overlay ou do rodapé da sheet. A confirmação de logout eleva o conteúdo a `z-70`, mas não eleva de modo equivalente seu backdrop.

### 3. O leitor novo e o CSS legado coexistem

O leitor reconstruído usa `reader-next-*`, sheets portalizadas e um reducer para tornar painel, seleção e cadastro mutuamente exclusivos. No mesmo CSS ainda existem contratos legados para `.reader-panel`, `.reader-overlay`, `.selection-sheet`, `.reader-topbar` e tokens `--z-reader-*`.

Mesmo quando essas classes não participam do fluxo principal atual, elas tornam a auditoria difícil e aumentam a chance de uma classe futura herdar uma regra de rolagem, `z-index` ou comportamento de touch não esperado. A coexistência também explica por que ajustes isolados de estilo podem parecer corrigir um estado e prejudicar outro.

### 4. O leitor tem donos de scroll corretos, mas a raiz precisa ser formalizada

No desktop, o documento e o painel contextual possuem suas próprias áreas roláveis com `overscroll-behavior: contain`. Isso é adequado. Contudo, a raiz do leitor usa `min-height: 100dvh`; para assegurar que apenas essas duas áreas sejam donas da rolagem, o layout desktop precisa de uma altura de viewport e de contenção explícitas.

No mobile, o documento volta a `overflow: visible` para que a página seja a dona natural da rolagem. Esse é um modelo válido, desde que sheets e diálogos bloqueiem de fato o documento enquanto estão abertos e mantenham apenas uma área interna rolável.

### 5. Foco e semântica estão desiguais entre primitives e modais manuais

`Sheet` e `Dialog` do Radix oferecem portal, foco modal e bloqueio de interação de fundo. Os formulários manuais não têm `role="dialog"`, `aria-modal`, foco inicial, retorno de foco ou Escape padronizado. Além da acessibilidade, essa diferença produz comportamentos de fundo inconsistentes: algumas superfícies bloqueiam a página por padrão e outras não.

## Arquitetura de correção proposta

### Princípio: uma superfície, um dono de scroll

Cada estado aberto deve ter exatamente um dono de rolagem.

| Estado | Dono permitido | Fundo |
|---|---|---|
| Página normal | Documento ou coluna específica do leitor | Rolável normalmente |
| Modal de formulário | Conteúdo do diálogo | Travado |
| Drawer lateral | Corpo interno da sheet, se exceder a altura | Travado |
| Bottom sheet | Corpo interno da sheet | Travado |
| Seleção curta | Nenhum; ações devem caber sem rolagem | Travado |
| Leitor desktop | Documento e painel contextual, de modo independente | Raiz travada |

### 1. Unificar a pilha de camadas

Criar uma escala semântica única, sem valores soltos: conteúdo, navegação fixa, chrome do leitor, overlay, sheet, diálogo, toast. O overlay e o conteúdo de cada primitive devem estar no mesmo patamar semântico, com o conteúdo apenas acima do próprio overlay. Navegação móvel jamais deve permanecer sobre uma superfície modal.

### 2. Migrar formulários manuais para primitives de diálogo

Os formulários de Palavra e Texto devem deixar de usar `modal-backdrop` manual e passar a `Dialog` portalizado. O diálogo receberá conteúdo com `max-height: calc(100dvh - margem)`, `overflow-y: auto` e `overscroll-behavior: contain`. Assim, backdrop, foco, Escape, retorno de foco e lock do documento passam a ter o mesmo contrato das demais superfícies.

### 3. Padronizar superfícies roláveis

Todo conteúdo de diálogo ou sheet que pode crescer deve ter uma região interna nomeada, por exemplo `OverlayScrollArea`. Essa região define `min-height: 0`, `overflow-y: auto`, `overscroll-behavior: contain`, padding com `safe-area-inset-bottom` e rolagem de toque. O container externo da surface não deve simultaneamente tentar rolar.

### 4. Formalizar os dois modelos do leitor

No desktop, a raiz do leitor deve ocupar a viewport e esconder a rolagem externa; documento e contexto mantêm suas próprias barras. No mobile, a página continua sendo a dona do conteúdo, mas qualquer `Sheet` aberta precisa bloquear o documento e oferecer somente o scroll interno da sheet. O reducer continuará garantindo exclusão mútua entre painel, seleção e cadastro.

### 5. Remover ou isolar contratos legados do leitor

Após a migração, regras antigas de `.reader-panel`, `.reader-overlay`, `.selection-sheet` e tokens associados devem ser removidas ou explicitamente isoladas em uma camada legada não carregada pelo leitor atual. Isso reduz efeitos colaterais e torna a escala de camadas auditável.

## Ordem de implementação recomendada

| Prioridade | Entrega | Motivo |
|---|---|---|
| P0 | Definir tokens únicos de `z-index` e elevar overlays/conteúdos de sheet acima da navegação móvel. | Corrige a relação estrutural entre drawer, nav e modal. |
| P0 | Converter os dois formulários manuais em `Dialog` portalizado. | Remove a fonte mais provável de scroll de fundo concorrente. |
| P1 | Criar uma área rolável padrão para diálogos e drawers. | Elimina rolagem dupla e o encadeamento ao atingir extremos. |
| P1 | Formalizar alturas do leitor por breakpoint e limpar estilos legados. | Protege leitura, painel e selection sheet contra regressões. |
| P2 | Criar testes de regressão de touch, teclado, foco e teclado virtual. | Mantém o comportamento estável em ciclos futuros. |

## Protocolo de validação posterior

1. Em 375 px, 768 px e 1280 px, abrir cada surface e tentar rolar o fundo, o conteúdo da surface e seus limites superior e inferior.
2. Abrir o formulário de Texto com muitas sentenças, rolar até o fim e testar com teclado virtual aberto.
3. Abrir a conta no mobile e confirmar que a navegação inferior está abaixo do overlay e da sheet.
4. No leitor mobile, testar painel, seleção com arrasto, cadastro e conta; nenhuma combinação inválida pode deixar duas superfícies ativas.
5. Verificar Escape, clique no backdrop, retorno de foco ao trigger e leitor de tela para todas as surfaces.
6. Confirmar que reduzir movimento remove transições não essenciais sem alterar o lock de scroll.

## Limites desta etapa

O projeto não foi alterado para corrigir scroll nesta fase. A única alteração documental é este diagnóstico e o planejamento associado. A execução deve começar apenas após a validação desta arquitetura e da ordem de prioridade.

## Revalidação prévia da etapa P0

Antes da implementação autorizada, foi confirmada a fronteira de escopo: a etapa P0 não converte os formulários, não altera o reducer do leitor e não muda a estrutura visual de páginas. Ela se limita a uma escala semântica de camada nas primitives compartilhadas, ao reposicionamento de overlays acima da navegação e ao lock robusto do documento enquanto os formulários manuais já existentes estão abertos.

O lock será aplicado somente aos formulários manuais de Palavras e Textos, pois sheets e diálogos do Radix já possuem o próprio ciclo modal. Essa separação evita duas bibliotecas concorrendo pelo mesmo `body`. A estratégia precisa preservar a posição de rolagem ao fechar, suportar efeitos aninhados e não interferir no leitor, que não receberá mudança nesta etapa.

## Contrato P0: camadas e lock de fundo

| Token | Valor | Responsabilidade |
|---|---:|---|
| `--layer-content` | 0 | Conteúdo rolável normal e cards. |
| `--layer-floating` | 20 | Acionadores flutuantes, como o medalhão de conta. |
| `--layer-navigation` | 30 | Navegação móvel fixa. |
| `--layer-reader-chrome` | 40 | Chrome fixo ou sticky do leitor fora de um estado modal. |
| `--layer-overlay` | 100 | Backdrop que interrompe interação e rolagem de fundo. |
| `--layer-sheet` | 110 | Conteúdo de sheet ou drawer acima do próprio backdrop. |
| `--layer-dialog` | 120 | Diálogo de confirmação acima de uma sheet. |
| `--layer-toast` | 130 | Feedback transitório acima de qualquer surface modal. |

As primitives `Sheet`, `Dialog` e `AlertDialog` devem consumir esses tokens, incluindo **tanto o overlay quanto o conteúdo**. O formulário manual usará o nível de overlay durante a etapa P0; sua migração para primitive permanece uma etapa posterior. Não serão modificadas regras funcionais do leitor nesta fase.

O lock manual será encapsulado em um hook exclusivo para os formulários existentes. Ao abrir, ele guarda a posição vertical, fixa o `body` nessa posição e desativa o overscroll da raiz. Ao fechar, restaura todos os estilos alterados e retorna à posição original. Um contador de locks impede que uma desmontagem precoce libere o documento enquanto outra instância manual ainda estiver aberta. Nenhuma surface Radix usará esse hook.

### Ressalva de teclado virtual

O lock por `body` fixo é o mecanismo escolhido para evitar que o fundo responda ao gesto em navegadores móveis. Em contrapartida, formulários longos com teclado virtual precisam ser testados em dispositivo real, pois a viewport visual pode se reduzir enquanto a raiz permanece fixa. Por isso, a etapa P0 não será considerada concluída apenas por testes de DOM: abrir o formulário de Texto, focar os campos inferiores e rolar a área interna no mobile passa a ser um critério bloqueante antes de avançar para a migração dos formulários.

## Resultado da implementação P0

A etapa P0 foi aplicada sem migrar formulários e sem alterar o leitor. Foi criada uma folha de fundação com a escala semântica de camadas e aplicada às primitives compartilhadas, ao backdrop manual, à navegação móvel, ao acionador flutuante e aos toasts. Com isso, overlay, sheet e diálogo passam a ter precedência clara sobre a navegação fixa.

Os formulários manuais de Palavras e Textos agora usam um lock de documento encapsulado. O hook guarda a posição da página, fixa a raiz enquanto o formulário está aberto, contém o overscroll e restaura integralmente os estilos e a posição ao fechar. O hook é limitado a esses formulários e não é acionado por sheets ou diálogos Radix.

A validação automatizada cobriu restauração de posição, lock concorrente, tokens de camada e uso exclusivo nos dois formulários. A composição normal de Palavras e Textos foi revisada em desktop e mobile. O teste manual de teclado virtual em dispositivo móvel permanece obrigatório antes da próxima etapa, conforme a ressalva acima.

A etapa também foi revisada em tablet. Como esta auditoria não dispõe de automação de gesto em um teclado virtual real, a verificação restante foi explicitamente isolada como pré-requisito da etapa P1, e não como uma suposição de que a P0 resolve sozinha a ergonomia de formulários longos.

## Reanálise: teclado virtual confirma falha de viewport

O teste em dispositivo Android confirmou a ressalva prevista: com o campo de texto em foco, o teclado virtual reduz a viewport **visual**, enquanto o formulário manual continua calculando sua altura máxima pelo viewport de layout (`90vh`). Como o lock P0 fixa o `body`, o formulário preserva uma área interna maior do que a área visível acima do teclado. O resultado observado é um formulário que segue atrás do teclado e não oferece uma área rolável efetiva para alcançar seus campos inferiores.

Essa evidência altera a correção, mas não invalida o objetivo de bloquear o fundo. A próxima intervenção deve manter o lock do documento e tornar o backdrop e o formulário conscientes de `window.visualViewport`: enquanto o teclado estiver aberto, a superfície fixa deve usar a altura e o deslocamento da viewport visual, e o formulário deve receber `max-height` calculada a partir dessa altura. Não será aplicado `touch-action: none`, pois a área interna precisa continuar recebendo rolagem vertical.

### Contrato da correção de teclado virtual

O hook de lock passa a sincronizar duas propriedades CSS apenas enquanto um formulário manual estiver aberto: `--manual-overlay-height`, derivada de `visualViewport.height`, e `--manual-overlay-top`, derivada de `visualViewport.offsetTop`. O backdrop deixa de depender do `inset: 0` quando esse lock está ativo e ocupa a altura visível real. O formulário mantém `overflow-y: auto`, recebe `max-height` a partir da mesma altura e preserva `overscroll-behavior: contain` e `touch-action: pan-y`.

O documento continuará fixo e nenhum listener será adicionado às sheets ou aos diálogos Radix. Os listeners de `resize` e `scroll` da `visualViewport` são anexados apenas no primeiro lock manual e removidos no último. Ao fechar, o hook restaura a posição do documento, os estilos anteriores e as duas propriedades CSS, sem deixar estado residual para a página seguinte.

### Implementação da correção de viewport

A correção foi aplicada ao lock manual compartilhado, preservando seu escopo exclusivo aos formulários de Palavras e Textos. A fundação de CSS agora limita o backdrop à altura da viewport visual e limita o formulário a essa mesma área com rolagem vertical interna. Os testes cobrem a sincronização de altura e deslocamento, a inscrição e remoção dos listeners e a restauração dos valores ao fechar. A confirmação em aparelho real permanece necessária para verificar o comportamento do navegador com teclado aberto.

## Reanálise estrutural após falha da correção incremental

As novas evidências mostram dois problemas encadeados. Primeiro, o backdrop e o formulário ainda vivem dentro de um `body` que passa a ser fixo pelo lock manual. No Android, esse arranjo desloca o contexto de posicionamento da surface e deixa de centralizá-la de forma confiável quando o navegador mostra ou remove o teclado. Segundo, a fundação de CSS é importada pela árvore de `App` antes do `index.css` global; portanto, algumas regras legadas do modal podem recuperar precedência no CSS compilado e anular os limites esperados.

Não é seguro continuar acumulando correções de viewport sobre esse modelo. O formulário de Texto precisa sair da árvore rolável da página e ser renderizado por um `Dialog` portalizado. Essa primitive já é usada no leitor, possui backdrop próprio, ciclo de foco e lock de documento independente. O conteúdo do formulário ficará em uma área interna rolável, com cabeçalho e fechamento estáveis; o container modal ficará centralizado e limitado por `dvh`. O hook manual será removido **somente do formulário de Texto** nessa migração. O formulário de Palavra manterá seu estado atual até o Texto ser validado positivamente no celular.

## P1: migração autorizada do formulário de Palavras

O usuário confirmou em dispositivo móvel real que o formulário de Texto portalizado permanece centralizado e permite rolar os campos com o teclado virtual aberto. Esse resultado satisfaz o bloqueio que mantinha o formulário de Palavras no modelo manual.

O formulário de Palavras será migrado para o mesmo contrato sem alterar os fluxos de criação, edição, descarte de captura pendente ou geração de pinyin. O `useDocumentScrollLock(showForm)` será removido, pois `Dialog` passa a ser o único proprietário de foco, backdrop e bloqueio do documento. O conteúdo seguirá uma estrutura com cabeçalho estável, área `word-form-dialog-scroll` como único dono de rolagem e rodapé estável com ações. O diálogo usará `dvh`, `overscroll-behavior: contain`, `touch-action: pan-y` e os tokens existentes de diálogo; o modal manual e o seu backdrop deixarão de participar deste fluxo.

Antes de publicar, a migração deve preservar abertura por teclado e toque, Escape, fechamento pelo botão, retorno de foco ao acionador, criação/edição e o comportamento de erro/sucesso via toast. A validação manual restante será solicitada no host publicado, com teclado virtual aberto, para confirmar o mesmo comportamento do formulário de Texto.
