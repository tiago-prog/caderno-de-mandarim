# Diagnóstico: prática agendada adicional

> **Status:** proposta para validação. Nenhuma regra SRS, estatística, fila ou interface foi alterada por este documento.

## Objetivo

A revisão atual já separa corretamente dois objetivos: a **revisão agendada** atende palavras vencidas e persiste as respostas; a **prática livre** sorteia palavras sem tocar em caixas, agenda ou estatísticas. A evolução proposta adiciona uma terceira escolha, **prática agendada adicional**, para quem terminou as palavras vencidas e deseja continuar estudando com efeitos reais no SRS.

O novo modo não substituirá a revisão vencida nem a prática livre. Ele somente ficará disponível como uma ação explícita após a agenda do dia estar vazia ou ter sido concluída.

| Modo | Origem da fila | Atualiza SRS | Atualiza estatísticas | Papel |
|---|---|---:|---:|---|
| Revisar agenda | Palavras com `nextReviewAt` vencido | Sim | Sim | Prioridade diária. |
| Prática livre | Amostra aleatória do vocabulário | Não | Não | Treino sem consequências. |
| Agendada adicional | Próximas palavras elegíveis, nunca vencidas pendentes | Sim | Sim | Continuidade opcional após a agenda. |

## Fluxo atual e implicações

A fila agendada atual consulta até 20 palavras cuja próxima revisão já venceu. A resposta usa uma única mutação que recalcula caixa e data, grava um histórico de revisão e incrementa total, revisões do dia, semana e constância. A prática livre mantém uma fila local e não invoca essa mutação.

Hoje, a mutação de resposta aceita qualquer palavra pertencente ao usuário. Portanto, simplesmente reutilizá-la para todas as palavras futuras permitiria antecipar palavras que ainda estão muito distantes, alterando intervalos sem uma regra explícita. Além disso, a função de agenda calcula o próximo intervalo a partir do intervalo corrente; repetir a mesma palavra várias vezes no mesmo dia poderia distorcer a progressão. A prática adicional precisa resolver esses dois pontos no servidor, e não apenas na interface.

## Alternativas para a fila adicional

| Alternativa | Regra | Vantagem | Risco |
|---|---|---|---|
| Todo vocabulário não vencido | Qualquer palavra futura pode entrar | Oferta ampla | Reagenda palavras muito adiantadas e incentiva repetições excessivas. |
| Próxima janela | Apenas palavras com revisão nos próximos três dias | Mantém proximidade com a agenda real | Pode deixar a fila pequena em cadernos novos. |
| Em aprendizagem | Apenas caixas 1 a 3 e revisão próxima | Prioriza retenção e reduz risco em palavras consolidadas | Menos variedade para quem quer revisar conteúdo avançado. |
| Curadoria manual | Estudante escolhe palavras | Controle máximo | Mais complexidade e pode confundir com prática livre. |

## Recomendação

A primeira versão deve combinar **próxima janela** e **em aprendizagem**. Depois de processar todas as palavras vencidas, o botão **Prática agendada adicional** busca no máximo dez palavras com caixa 1 a 3, `nextReviewAt` entre agora e três dias, ordenadas pela próxima data. Palavras já respondidas naquele dia ficam excluídas da fila adicional.

Essa opção faz o que foi solicitado — cada resposta persiste, atualiza agenda e conta nas estatísticas — sem permitir que a prática extra mova palavras consolidadas de intervalo longo de forma prematura. Se não houver candidatos, a interface deve explicar isso e oferecer prática livre como alternativa.

## Proteções obrigatórias

| Proteção | Regra no servidor | Motivo |
|---|---|---|
| Agenda vencida primeiro | Não oferecer fila extra enquanto houver palavra vencida | Preserva a prioridade pedagógica da revisão diária. |
| Janela limitada | `nextReviewAt` até três dias à frente | Evita antecipar revisões remotas. |
| Caixas iniciais | Incluir somente boxes 1–3 na primeira versão | Protege palavras já consolidadas. |
| Uma resposta por palavra/dia | Consultar o histórico do dia antes de formar e validar a fila | Evita acelerar a mesma palavra repetidamente. |
| Validação transacional | Revalidar elegibilidade dentro da mutação antes de gravar | Evita corrida entre abas ou sessões. |
| Transparência | Avisar que o modo atualiza agenda e estatísticas | Mantém distinção clara da prática livre. |

## Interface proposta

No painel de revisão, a escolha principal continua igual. Quando não houver palavras vencidas, o cartão de agenda troca o estado “Nada vencido agora” por uma ação secundária: **Continuar com agenda**. Ao acioná-la, um bloco de confirmação informa quantas palavras próximas serão praticadas e que as respostas atualizam caixas, agenda e estatísticas. A prática livre continua visível e separada, com a promessa atual de não alterar o banco.

Na conclusão da revisão agendada normal, a ação principal permanece concluir. Uma opção secundária pode convidar a iniciar a sessão adicional somente quando houver candidatos elegíveis. A sessão deve se identificar como **prática agendada adicional** no progresso e na conclusão, sem sugerir que havia itens vencidos.

## Critérios de aceite para futura implementação

1. A fila adicional nunca aparece enquanto houver revisões vencidas.
2. Ela retorna somente palavras nas caixas 1–3 e até três dias à frente, sem palavras respondidas no mesmo dia.
3. Cada resposta atualiza `words`, histórico de `reviews`, contadores diários/semanais/totais e constância exatamente uma vez.
4. Uma tentativa de responder palavra não elegível retorna erro seguro, sem alterar agenda ou estatística.
5. Prática livre continua sem chamadas persistentes e sem alteração de contadores.
6. A interface diferencia visual e semanticamente agenda vencida, sessão adicional e prática livre.
7. Testes cobrem fila vazia, agenda pendente, janela temporal, exclusão por revisão no dia, concorrência e falha de gravação.

## Decisão solicitada

A recomendação é implementar a fila adicional limitada a caixas 1–3 e aos próximos três dias. Antes de escrever código, falta apenas confirmar se essa janela de três dias e o limite de dez cartões combinam com sua rotina, ou se prefere outros limites.
