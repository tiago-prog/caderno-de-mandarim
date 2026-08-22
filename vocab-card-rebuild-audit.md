# Auditoria do card de vocabulário

## Objetivo

Reconstruir a ficha de palavra da aba **Palavras** sem trocar sua identidade visual atual — o campo de escrita tianzige, papel marfim e hierarquia hanzi/pinyin/significado —, eliminando dependências frágeis entre as ações, o indicador SRS e elementos que podem se sobrepor em telas pequenas.

## Leitura da implementação atual

| Área | Estado atual | Risco ou lacuna observada |
|---|---|---|
| Estrutura | O card concentra escrita, significado, etiquetas, estágio SRS e dois controles absolutos em um único `article`. | A aparência é de cartão interativo, mas não há uma ação primária associada ao próprio cartão. |
| Indicador SRS | O ponto de estado fica absoluto no canto superior direito e desaparece no hover para dar lugar às ações. | O estado deixa de estar visível justamente quando a pessoa interage; em dispositivos de toque, ele é ocultado de forma permanente. |
| Ações de editar e excluir | Os botões são absolutos e surgem somente em hover no desktop. | Não há regra equivalente para `:focus-within`; navegação por teclado pode encontrar controles inicialmente invisíveis. Em mobile, os botões dividem o mesmo quadrante do pinyin. |
| Informação lexical | O hanzi ocupa o centro do tianzige e o pinyin fica no alto; significado e estágio ficam abaixo. | A leitura está correta, mas o bloco inferior não explica visualmente que o estágio é o estado de estudo da palavra. |
| Sobreposições | O formulário usa backdrop fixo com z-index superior à navegação móvel e os cards não criam um contexto local explícito de isolamento. | A abertura do formulário funciona, mas o contrato de camadas do card não está documentado e pode se tornar frágil com novos menus ou tooltips. |
| Mobile | A grade usa duas colunas e preserva ações sempre expostas. | Em cards estreitos, a faixa de ações compete com pinyin e reduz a área de toque para itens próximos. |

## Contratos da reconstrução

O novo componente preservará os dados e ações já ligados ao backend — editar, remover, exibir caixa SRS, etiquetas e cadastro de capturas pendentes. Ele terá um cabeçalho próprio de controle, com o estágio SRS visível e as ações agrupadas sem cobrir o pinyin. O campo tianzige continuará inteiramente dedicado ao hanzi.

As ações serão acessíveis por foco, terão rótulos claros e não dependerão exclusivamente de `hover`. O card criará um contexto local de empilhamento, mas permanecerá abaixo de diálogos e da navegação móvel. O formulário continuará sendo a superfície modal de maior precedência, preservando seus controles de fechamento e o backdrop.

## Critérios de aceite

| Critério | Verificação |
|---|---|
| Sem colisão entre status, pinyin e ações | Inspeção visual em largura desktop e mobile; ações em uma faixa própria. |
| Estado SRS sempre disponível | O marcador e o rótulo continuam visíveis em repouso, foco e ação. |
| Controles previsíveis | Editar e excluir aparecem em hover e foco no desktop; ficam visíveis e espaçados em mobile. |
| Camadas seguras | Nenhuma parte do card supera a navegação fixa ou o backdrop/modal de edição. |
| Integração preservada | Edição, exclusão, criação e conversão de captura continuam acionando as mesmas mutações. |

## Resultado da reconstrução

O cartão foi extraído para o componente `VocabularyCard`. A nova estrutura cria uma faixa superior de controle com o ponto e o rótulo do estágio SRS à esquerda e as ações de editar e excluir à direita. O pinyin permanece dentro da área tianzige, em uma zona separada; assim, nenhum controle absoluto ocupa sua mesma região.

A ficha usa `isolation:isolate` e `z-index: 0` somente como contexto local. As ações não têm mais empilhamento global ou posicionamento absoluto: ficam no fluxo da faixa de controle. O backdrop de formulário segue sendo a superfície fixa de maior precedência, e a navegação móvel continua acima do conteúdo normal da página.

| Validação | Resultado |
|---|---|
| Desktop, 1280 px | Estágio, ações, pinyin, hanzi, significado e etiquetas ficam em regiões próprias, sem sobreposição. |
| Mobile, 375 px | Os controles permanecem acessíveis sem invadir o pinyin; a ficha continua em grade de duas colunas e preserva a navegação inferior fixa. |
| Acessibilidade | Ações estão em grupo nomeado, possuem rótulos individuais e ficam visíveis sem depender de hover. |
| Regressão de dados | A página preserva `openEdit`, confirmação antes de exclusão e as mutações existentes de criação, atualização, remoção e capturas pendentes. |
