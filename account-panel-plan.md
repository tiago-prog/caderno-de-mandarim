# Plano: conta e logout visíveis

## Decisão de produto

O logout deixará de ser uma ação isolada e escondida no rodapé da sidebar. A proposta é criar uma única experiência de conta, reconhecível em todas as superfícies do produto: um **medalhão circular de perfil** abre um **painel de conta**. O painel apresenta a pessoa conectada, informa o contexto da sessão e concentra a ação de sair em uma área deliberada.

Essa solução resolve os dois problemas atuais. No desktop, a conta deixa de depender do canto inferior esquerdo; no mobile, ela passa a existir sem ampliar a barra de navegação de quatro itens. No leitor, a conta continua alcançável sem abandonar o texto.

> A ação de sair deve ser clara e fácil de encontrar, mas não competir com a tarefa principal de estudar, ler ou capturar uma palavra.

## Arquitetura de interface

| Contexto | Acionador circular | Painel | Motivo |
|---|---|---|---|
| Desktop, páginas principais | Medalhão fixo no canto superior direito da área de trabalho, fora da sidebar. | Drawer à direita, até 360 px. | Torna a conta visível sem deslocar a navegação principal. |
| Mobile, páginas principais | Medalhão flutuante acima da navegação inferior e da safe area. | Bottom drawer, até 72dvh. | Mantém o toque acessível e evita criar um quinto item apertado na navegação. |
| Leitor, desktop | Medalhão compacto na barra superior, ao lado de Capturar e Painel. | Drawer à direita. | A conta permanece acessível sem sair da leitura. |
| Leitor, mobile | Medalhão de 36–40 px na barra superior, após Capturar. | Bottom drawer. | Não disputa a parte inferior com selection sheet, formulário ou controles de leitura. |

O medalhão mostra a inicial da pessoa conectada. Quando não houver nome, usa `生`, o símbolo já presente na identidade do caderno. Ele terá borda de tinta, fundo de papel, estado ativo coral e alvo mínimo de toque de 44 px fora do leitor e 36–40 px dentro da barra compacta.

## Conteúdo do painel

O primeiro lançamento será propositalmente enxuto. Não haverá opções fictícias ou configurações sem função. O painel terá uma identidade de papel editorial e três regiões: cabeçalho de conta, contexto de estudo e saída segura.

| Região | Conteúdo | Comportamento |
|---|---|---|
| Cabeçalho | Medalhão, nome e e-mail da sessão. | Texto real vindo de `useAuth()`. |
| Contexto | `生词本 · Caderno de estudo` e uma frase curta de continuidade. | Informativo; não cria uma funcionalidade inexistente. |
| Saída | Botão de texto e ícone **Sair desta sessão**. | Abre confirmação antes de executar `logout()`. |

No desktop, o painel será um drawer lateral opaco. Em mobile, será um bottom drawer com puxador visual, área respeitando `safe-area-inset-bottom` e sem fundo translúcido. Em ambos, utilizará o componente de sheet já existente, portalizado fora da árvore rolável.

## Fluxos e camadas

1. A pessoa toca ou clica no medalhão.
2. O painel de conta abre; foco vai ao título do painel.
3. O botão **Sair desta sessão** abre uma confirmação curta: “Você precisará entrar novamente para continuar estudando.”
4. Ao confirmar, o botão fica indisponível enquanto `logout()` é executado. A sessão é encerrada e o fluxo de autenticação assume a navegação.
5. Ao cancelar, o foco retorna ao botão de saída; ao fechar o painel, retorna ao medalhão.

No leitor, o acionador continua visível durante a leitura normal. Ele ficará temporariamente indisponível quando existir uma surface modal do leitor — selection sheet, painel móvel ou cadastro — para impedir pilhas concorrentes de overlays. O estado indisponível deve ser comunicado visualmente, sem esconder o controle.

## Acessibilidade e critérios de aceite

| Critério | Aceite |
|---|---|
| Nome acessível | O medalhão informa “Abrir conta de {nome}”; o fallback usa “Abrir conta”. |
| Teclado | Tab alcança o medalhão; Enter/Espaço abre; Escape fecha; o foco retorna ao acionador. |
| Leitor de tela | Título, descrição e confirmação de saída estão associados ao drawer e ao diálogo. |
| Toque | O alvo do medalhão é de pelo menos 44 px nas telas gerais. |
| Camadas | O drawer usa portal e fica acima do conteúdo, mas não pode concorrer com sheets e diálogos do leitor. |
| Movimento | A transição usa `transform` e `opacity`, respeitando `prefers-reduced-motion`. |
| Regressão | Captura, painel do leitor, registro de palavra e navegação móvel continuam funcionando. |

## Plano de implementação após aprovação

1. Criar `AccountPanel.tsx`, com trigger, drawer e confirmação de logout apoiados pelos componentes existentes de sheet e alert dialog.
2. Substituir o card de perfil da sidebar pelo novo ponto de conta e montar o medalhão nos contextos desktop e mobile.
3. Integrar a variante compacta no topo do leitor, recebendo o estado de surface do `readerMachine` para evitar colisões.
4. Criar testes para presença, foco, logout e bloqueio de sobreposições; validar em 1280 px, 768 px, 375 px e no leitor com captura ativa.
5. Salvar um checkpoint somente depois de validar a sessão de saída e a restauração do foco.
