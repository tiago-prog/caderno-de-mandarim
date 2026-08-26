# Diagnóstico — Camada social do 生词本

**Status:** análise de produto e arquitetura; nenhuma funcionalidade social foi implementada nesta etapa.

## Visão geral

A ideia é coerente com o caderno de estudo, desde que a camada social seja construída com **privacidade como padrão**, identidade pesquisável separada do e-mail e compartilhamento que crie uma cópia independente para quem recebe. O perfil próprio pode ser aberto pelo avatar, aproveitando o painel de conta já existente, sem criar uma segunda navegação global.

A recomendação é não começar por uma rede social aberta. O primeiro ciclo deve entregar identidade, descoberta controlada e compartilhamento privado de leituras. Curtidas, comentários, feed público e rankings podem ficar para depois, pois acrescentam moderação, notificações e risco de exposição sem serem necessários para o objetivo principal: estudar mandarim com amigos.

## O que já existe e o que falta

| Área | Situação atual | Consequência para a nova camada |
|---|---|---|
| Identidade | O usuário autenticado possui nome, e-mail e `openId`; o e-mail não deve ser pesquisável. | É necessário criar um identificador público, como `@handle`, com unicidade e validação. |
| Avatar | O avatar abre um painel com identidade e logout. | O painel é o ponto natural para **Meu perfil**, estatísticas e privacidade. |
| Navegação | Existem Início, Palavras, Textos e Revisão. | Perfil próprio pode ser uma rota `/profile`; descoberta pode ser uma aba dentro dele ou `/people`. |
| Textos | Pertencem ao usuário e não possuem visibilidade ou compartilhamento. | Compartilhar deve ser uma ação explícita, nunca tornar textos públicos automaticamente. |
| Métricas | Já existem streak, revisões e estados de vocabulário. | O perfil pode compor estatísticas sem duplicar as métricas de estudo. |
| API | Não há procedimentos para perfis, busca, amizades ou compartilhamentos. | Será necessário um router social separado, com autorização por procedimento. |

## Modelo recomendado de identidade e privacidade

O perfil terá um **nome de exibição** e um **handle público** único. O handle será usado na busca; nome e e-mail não serão usados como mecanismo de descoberta. O e-mail permanecerá sempre privado. O `openId` também nunca será exposto no cliente ou na URL pública.

Recomendo três estados de visibilidade para o perfil: **Privado**, **Pesquisável** e **Amigos**. Para a primeira versão, o padrão deve ser **Privado**, alinhado ao pedido de poder deixar o perfil “off”. Em Privado, a pessoa não aparece em buscas e somente o próprio perfil é acessível. Em Pesquisável, o perfil básico pode aparecer para quem procura pelo handle. Em Amigos, o perfil aparece apenas para conexões aprovadas.

| Dado | Próprio usuário | Amigos aprovados | Outros usuários |
|---|---:|---:|---:|
| Nome de exibição e handle | Sim | Conforme visibilidade | Somente se pesquisável |
| E-mail | Sim | Não | Não |
| Textos e conteúdo chinês | Sim | Somente se compartilhado | Nunca por padrão |
| Estatísticas escolhidas | Sim | Conforme opção | Conforme opção |
| Streak e selo | Sim | Conforme opção | Conforme opção |
| Palavras capturadas | Sim | Não por padrão | Não |

## Compartilhamento de textos

Foram comparados três modelos. O link público é simples, mas pode vazar conteúdo de estudo e é difícil de revogar. O envio direto para usuários aprovados é mais seguro, mas exige relacionamento. A cópia para a biblioteca do destinatário preserva a utilidade do texto sem transformar o original em um documento compartilhado permanentemente.

| Modelo | Benefício | Risco ou custo | Recomendação |
|---|---|---|---|
| Link público | Fácil de enviar fora do app. | Conteúdo pode ser encaminhado; revogação e privacidade são mais difíceis. | Adiar ou deixar opt-in explícito. |
| Envio direto a amigo | Controle de destinatário e boa experiência social. | Exige pedido/aceite e notificações. | **Recomendado para a primeira versão.** |
| Copiar para a biblioteca | Destinatário pode editar e estudar sem afetar o autor. | Precisa indicar autoria e origem. | **Usar junto do envio direto.** |

O fluxo recomendado é: o autor toca **Compartilhar**, pesquisa um amigo aprovado ou escolhe um destinatário permitido, confirma o envio e o destinatário recebe uma cópia. A cópia terá `sharedFromUserId` e `sourceTextId` para atribuição e auditoria, mas será independente: editar ou remover a cópia não altera o texto original. O autor poderá revogar novos acessos; cópias já aceitas devem permanecer claramente identificadas como cópias recebidas, conforme a regra de produto escolhida.

O botão de compartilhamento deve aparecer no card de texto e no cabeçalho do leitor. Antes de enviar, uma confirmação mostrará título e destinatário, mas não deve exibir o texto inteiro em uma janela pequena. Nunca compartilhar palavras pessoais capturadas, histórico de revisão ou estatísticas junto com o texto sem uma escolha separada.

## Perfil próprio e descoberta

O avatar abrirá um painel com duas ações: **Ver meu perfil** e **Configurações de privacidade**, mantendo o logout no mesmo lugar. A página de perfil mostrará o nome, handle, selo de streak, estatísticas autorizadas e textos compartilhados/recebidos. A busca poderá ficar em uma aba **Pessoas**, com resultados mínimos: avatar, nome, handle, selo e botão **Adicionar** ou **Solicitar amizade**.

A primeira versão deve usar pedidos de amizade, não uma conexão automática ao pesquisar. O destinatário aceita ou recusa; até o aceite, nenhum conteúdo ou estatística restrita aparece. É indispensável incluir **bloquear** e **remover amizade** desde o início. Denúncia pode ser adicionada junto se o perfil for pesquisável para qualquer usuário.

## Estatísticas e selos chineses

As estatísticas devem ser objetivas e derivadas dos dados reais do caderno. **Textos adicionados** conta textos criados pelo usuário; **textos lidos** conta textos distintos marcados como concluídos; **sequência atual** usa a sequência já registrada pelo sistema; e **melhor sequência** só deve ser exibida depois que houver um campo histórico confiável, para não confundir o valor atual com o recorde.

O perfil pode permitir que cada usuário escolha quais métricas ficam públicas. Minha recomendação inicial é deixar nome, handle e selo visíveis conforme a visibilidade do perfil, enquanto textos adicionados, textos lidos e streak detalhado ficam privados por padrão e podem ser ativados individualmente.

Os selos podem usar caracteres chineses e uma escala visual discreta. Eles não representam uma avaliação social nem uma promessa de domínio; são apenas marcos de consistência calculados pelo próprio app.

| Faixa de sequência | Selo | Tratamento visual sugerido |
|---|---|---|
| 1–2 dias | 初学 · início | Jade suave |
| 3–6 dias | 渐进 · avanço | Ocre |
| 7–13 dias | 持续 · constância | Coral |
| 14–29 dias | 坚持 · persistência | Vermelho queimado |
| 30+ dias | 温故 · prática contínua | Azul-tinta com detalhe dourado |

A regra deve usar a sequência real de revisões, não logins ou visitas. Se o usuário perder a sequência, o selo atual deve refletir a nova faixa sem apagar o histórico futuro; um recorde separado poderá ser considerado numa etapa posterior.

## Modelo de dados futuro

A implementação deve ser separada do router de aprendizagem e seguir o padrão Drizzle existente. O núcleo provável será uma extensão de `users` para handle, nome público, visibilidade e preferências de estatística; uma tabela `friendships` para pedidos, aceite, recusa e bloqueio; uma tabela `textShares` para envio, estado, origem e cópia; e, opcionalmente, uma tabela de notificações sociais.

| Entidade | Responsabilidade | Proteção essencial |
|---|---|---|
| `users`/perfil | Identidade pública e privacidade. | Handle único; e-mail nunca pesquisável. |
| `friendships` | Relação e estado do pedido. | Apenas participantes podem ler ou alterar. |
| `textShares` | Convite, aceite, revogação e atribuição da cópia. | Autoriza origem e destinatário em cada operação. |
| `profileStats` ou leitura agregada | Estatísticas públicas selecionadas. | Não expor palavras, textos ou histórico sem opt-in. |

## Roadmap recomendado

| Etapa | Escopo | Critério de aceite |
|---|---|---|
| 1. Perfil próprio | Rota pelo avatar, handle, estatísticas reais, selos e controles de privacidade. | O usuário vê e edita apenas o próprio perfil; e-mail não aparece publicamente. |
| 2. Descoberta controlada | Aba Pessoas, busca por handle, pedidos, aceitar/recusar, bloquear e remover. | Usuários privados não aparecem; contatos não veem conteúdo além do permitido. |
| 3. Compartilhamento privado | Botão no card e leitor, envio a amigo e cópia independente na biblioteca. | Autor e destinatário têm permissões distintas e o texto original não é alterado. |
| 4. Notificações e refinamento | Caixa de pedidos/compartilhamentos e preferências de notificação. | Nenhuma notificação expõe conteúdo sensível no título ou preview. |
| 5. Compartilhamento por link | Link somente se houver opt-in, revogação e página de leitura pública controlada. | O autor sabe exatamente o que ficará público e pode revogar o acesso. |

## Recomendação final

A ideia vale a pena, mas a ordem mais segura é **perfil próprio → privacidade → amizade → compartilhamento por cópia → notificações → link público opcional**. O perfil deve ser acessível pelo avatar, enquanto a pesquisa deve usar handle e pedidos de amizade. Os selos chineses e as estatísticas dão personalidade ao produto sem exigir feed, likes ou rankings.

A proposta aguarda aprovação antes de qualquer alteração de schema, router ou interface. A telemetria P2 continua fora deste escopo.


## Refinamento aprovado para os selos: linha cumulativa de conquistas

Os selos serão tratados como uma **coleção histórica de conquistas**, e não como um único selo que muda de cor. No perfil, a pessoa verá todos os marcos já desbloqueados em sequência, com o selo atual destacado e o próximo marco apresentado como objetivo. Um selo conquistado permanece visível mesmo quando a sequência atual diminui, pois ele representa um marco que realmente foi alcançado.

| Estado | Aparência no perfil | Regra |
|---|---|---|
| Conquistado | Cor plena, caractere chinês visível e data/faixa opcional. | Já foi alcançado ao menos uma vez. |
| Próximo objetivo | Cor de destaque suave, contorno e progresso restante. | É o primeiro marco ainda não conquistado. |
| Futuro | Neutro, discreto e sem exigir informação adicional. | Marcos posteriores ainda bloqueados. |

A sequência visual poderá seguir da esquerda para a direita ou de cima para baixo no mobile, com uma linha que lembre um percurso de mérito. O selo atual recebe maior contraste, mas não apaga os anteriores. A tela também deve comunicar a diferença entre **sequência atual** e **conquistas históricas**, para evitar a impressão de que uma quebra de streak remove o progresso.

A primeira versão deve derivar a conquista a partir de marcos reais de sequência, sem criar uma tabela de usuários ou uma competição. O perfil pode mostrar, por exemplo, `初学`, `渐进`, `持续`, `坚持` e `温故` como etapas cumulativas. A obtenção deve ser idempotente: recalcular o perfil várias vezes não duplica selos nem altera datas já registradas. Se a equipe desejar exibir a data de cada conquista, será necessário persistir o primeiro momento em que cada faixa foi alcançada; caso contrário, a interface pode mostrar apenas a ordem e a faixa.

Esse refinamento entra na **Etapa 1 — Perfil próprio** do roadmap social e não muda a recomendação de privacidade: o usuário controla se seus selos aparecem para amigos ou para perfis pesquisáveis. O selo pode ser público sem expor textos, palavras, e-mail ou histórico detalhado.
