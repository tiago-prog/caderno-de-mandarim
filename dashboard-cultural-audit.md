# Auditoria cultural do dashboard

## Diagnóstico

A estrutura atual é funcional e editorialmente limpa, mas a entrada ainda poderia pertencer a qualquer ferramenta de estudo: a saudação **“Bom estudo.”** é genérica e a marca se limita ao pequeno selo na navegação lateral. Em mobile, essa assinatura desaparece por completo, deixando a primeira tela sem um elemento cultural distintivo.

O dashboard legado priorizava uma entrada situacional: o estado de hoje, uma revisão curta, constância e a continuidade de leitura. Esse contrato deve ser preservado. A referência legada também confirma que o produto funciona melhor quando a mensagem principal traduz a ação de estudo do dia em vez de apenas oferecer uma saudação neutra.

| Elemento | Preservar | Revisar |
|---|---|---|
| Ação principal | CTA para revisão ou textos, conforme a agenda. | Dar-lhe uma âncora cultural e mais protagonismo no pórtico. |
| Dados do dia | Revisão pendente, constância, vocabulário e leitura em foco. | Reorganizar para que o estado de hoje seja lido a partir do pórtico. |
| Marca lateral | Selo `生`, wordmark `生词本` e paleta de tinta/coral. | Criar uma versão de entrada com presença também em mobile. |
| Saudação | Linguagem acolhedora. | Trocar “Bom estudo.” por uma abertura que remeta a revisão, continuidade e caderno. |

## Direção proposta: Pórtico do Caderno

O dashboard passará a abrir com um **pórtico de estudo**: uma marca-selo mais expressiva, o nome `生词本`, a inscrição `词语札记` (“notas de vocabulário”) e o mote `温故而知新`, apresentado como uma pequena máxima de estudo. A tradução de apoio será escrita em português simples: **“Rever o que já se sabe abre caminho para o novo.”**

Visualmente, o pórtico combinará papel marfim, tinta azul-escura, coral de selo e um traço inspirado no quadro de escrita tianzige. Ele preservará a sobriedade do projeto: nada de ilustrações genéricas, ícones decorativos aleatórios ou uma logomarca que dependa de tipografia gerada. Abaixo, a ação diária continuará direta e funcional, inspirada no padrão situacional do dashboard legado.

## Critérios de aceite

| Critério | Resultado esperado |
|---|---|
| Identidade | A primeira tela comunica imediatamente que este é um caderno de estudo de mandarim. |
| Cultura sem estereótipo | Referências estão em escrita, selo, papel e prática de revisão; não em ornamentos genéricos. |
| Função | CTA, contagem de revisão, constância, leitura e vocabulário continuam visíveis e acionáveis. |
| Mobile | A assinatura do produto permanece presente mesmo sem sidebar. |
| Acessibilidade | Elementos de marca decorativos ficam fora da árvore de leitura; ações mantêm texto claro. |

## Resultado visual da implementação

O dashboard agora abre como um pórtico de estudo. Em desktop, o selo `生词`, o nome `生词本`, a inscrição `词语札记` e o mote formam uma assinatura visual anterior aos dados do dia. A caixa **今日功课 · HOJE** mantém a decisão prática do dashboard legado: levar a pessoa para revisão, continuidade de leitura ou início da biblioteca de acordo com o estado real do caderno.

Em mobile, o selo e o mote permanecem acima da ação diária, compensando a ausência da barra lateral. A composição em uma coluna não esconde o CTA, a revisão de hoje, a constância ou a leitura em foco.

No intervalo de tablet, entre 721 px e 960 px, o pórtico também passa a uma coluna. Essa regra evita que a largura reduzida pela sidebar force o mote chinês a quebrar verticalmente e mantém o selo, a máxima e a ação diária em leitura natural.
