# Diagnóstico: prática agendada adicional

> **Status:** proposta para validação. Nenhuma regra SRS, estatística, fila ou interface foi alterada por este documento.

## Objetivo

A revisão atual já separa corretamente dois objetivos: a **revisão agendada** atende palavras vencidas e persiste as respostas; a **prática livre** sorteia palavras sem tocar em caixas, agenda ou estatísticas. A evolução proposta adiciona uma terceira escolha, **prática agendada adicional**, para quem terminou as palavras vencidas e deseja continuar estudando com efeitos reais no SRS.

O novo modo não substituirá a revisão vencida nem a prática livre. Ele somente ficará disponível como uma ação explícita após a agenda do dia estar vazia ou ter sido concluída.

| Modo | Origem da fila | Atualiza SRS | Atualiza estatísticas | Papel |
|---|---|---:|---:|---|
| Revisar agenda | Palavras com `nextReviewAt` vencido | Sim | Sim | Prioridade diária. |
| Prática livre | Amostra aleatória do vocabulário | Não | Não | Treino sem consequências. |
| Agendada adicional | Palavras priorizadas para reforço, inclusive já vistas no dia | Condicional | Sim | Continuidade opcional após a agenda. |

## Fluxo atual e implicações

A fila agendada atual consulta até 20 palavras cuja próxima revisão já venceu. A resposta usa uma única mutação que recalcula caixa e data, grava um histórico de revisão e incrementa total, revisões do dia, semana e constância. A prática livre mantém uma fila local e não invoca essa mutação.

Hoje, a mutação de resposta aceita qualquer palavra pertencente ao usuário. Portanto, simplesmente reutilizá-la para todas as palavras futuras permitiria antecipar palavras que ainda estão muito distantes, alterando intervalos sem uma regra explícita. Além disso, a função de agenda calcula o próximo intervalo a partir do intervalo corrente; repetir a mesma palavra várias vezes no mesmo dia poderia distorcer a progressão. A prática adicional precisa resolver esses dois pontos no servidor, e não apenas na interface.

## Alternativas para a fila adicional

| Alternativa | Regra | Vantagem | Risco |
|---|---|---|---|
| Todo vocabulário não vencido | Qualquer palavra futura pode entrar | Oferta ampla | Reagenda palavras muito adiantadas e incentiva repetições excessivas. |
| Próxima janela | Apenas palavras com revisão nos próximos três dias | Mantém proximidade com a agenda real | Pode deixar a fila pequena em cadernos novos. |
| Repetição diária | Permite palavras já respondidas no dia | Atende reforço de cadernos pequenos | Exige separar reforço de avanço de agenda. |
| Priorização ponderada | Favorece caixas baixas, dificuldade/esquecimento e data próxima, com sorteio parcial | Direciona o esforço sem monotonia | Precisa de explicação simples na interface. |
| Curadoria manual | Estudante escolhe palavras | Controle máximo | Mais complexidade e pode confundir com prática livre. |

## Recomendação

A primeira versão deve combinar **próxima janela**, **em aprendizagem** e **repetição permitida**. Depois de processar todas as palavras vencidas, o botão **Prática agendada adicional** monta uma fila de reforço adaptada ao tamanho do caderno. Em cadernos com até dez palavras ativas, todas podem reaparecer, inclusive as já vistas no dia. Em cadernos maiores, a fila contém até dez palavras escolhidas com prioridade para caixas 1–3, avaliações recentes de esquecimento ou dificuldade, revisões próximas e uma parcela de aleatoriedade para não transformar o modo em uma sequência previsível.

Cada resposta continua registrada e conta nas estatísticas de estudo. Porém, uma palavra já agendada ou respondida no mesmo dia não deve avançar automaticamente de caixa nem ter seu intervalo dobrado pela segunda vez. Respostas `hard` e `easy` posteriores funcionam como **reforço registrado**, preservando `box`, `nextReviewAt` e `lastReviewedAt`; uma resposta `forgot` continua sendo significativa e pode recolocar a palavra na caixa inicial com revisão para o dia seguinte. Assim, o usuário pode repetir poucas palavras quantas vezes precisar sem acelerar artificialmente a agenda, ao mesmo tempo em que um esquecimento real volta ao SRS.

## Proteções obrigatórias

| Proteção | Regra no servidor | Motivo |
|---|---|---|
| Agenda vencida primeiro | Não oferecer fila extra enquanto houver palavra vencida | Preserva a prioridade pedagógica da revisão diária. |
| Janela limitada | `nextReviewAt` até três dias à frente | Evita antecipar revisões remotas. |
| Caixas e urgência | Priorizar boxes 1–3, dificuldade/esquecimento e revisão próxima; permitir diversidade com sorteio | Direciona reforço sem excluir todo o vocabulário. |
| Repetição sem avanço | Segunda resposta `hard`/`easy` no mesmo dia grava reforço e estatística, mas preserva caixa e agenda | Evita acelerar a mesma palavra repetidamente. |
| Esquecimento significativo | Repetição `forgot` pode mover para caixa 1 e trazer a revisão para amanhã | Protege a retenção quando o estudante realmente falha. |
| Validação transacional | Revalidar elegibilidade dentro da mutação antes de gravar | Evita corrida entre abas ou sessões. |
| Transparência | Avisar que o modo atualiza agenda e estatísticas | Mantém distinção clara da prática livre. |

## Interface proposta

No painel de revisão, a escolha principal continua igual. Quando não houver palavras vencidas, o cartão de agenda troca o estado “Nada vencido agora” por uma ação secundária: **Continuar com agenda**. Ao acioná-la, um bloco de confirmação informa quantas palavras próximas serão praticadas e que as respostas atualizam caixas, agenda e estatísticas. A prática livre continua visível e separada, com a promessa atual de não alterar o banco.

Na conclusão da revisão agendada normal, a ação principal permanece concluir. Uma opção secundária pode convidar a iniciar a sessão adicional somente quando houver candidatos elegíveis. A sessão deve se identificar como **prática agendada adicional** no progresso e na conclusão, sem sugerir que havia itens vencidos.

## Critérios de aceite para futura implementação

1. A fila adicional nunca aparece enquanto houver revisões vencidas.
2. Em caderno pequeno, as palavras podem reaparecer mesmo após uma resposta no dia; em caderno grande, a fila combina prioridade de reforço e aleatoriedade.
3. A primeira resposta agendada ou uma resposta `forgot` atualiza agenda; reforços `hard`/`easy` repetidos no dia preservam caixa e datas.
4. Cada resposta persiste histórico e contadores diários/semanais/totais exatamente uma vez, distinguindo reforço de avanço de agenda para relatórios futuros.
5. Prática livre continua sem chamadas persistentes e sem alteração de contadores.
6. A interface diferencia visual e semanticamente agenda vencida, sessão adicional e prática livre.
7. Testes cobrem fila pequena, amostragem ponderada, repetição no dia, esquecimento no reforço, concorrência e falha de gravação.

## Decisão solicitada

A recomendação revisada é implementar a fila adicional com repetição permitida, priorização de reforço e uma amostra de até dez cartões em cadernos maiores. Antes de escrever código, falta apenas confirmar se você aceita a regra conservadora: reforço repetido `hard`/`easy` conta como estudo, mas não move a agenda; somente um novo `forgot` a aproxima novamente.
