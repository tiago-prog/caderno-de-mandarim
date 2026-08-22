# Diagnóstico de experiência de estudo

> **Status:** recomendação para discussão. Este documento não altera o comportamento do aplicativo, o banco de dados ou as preferências atuais.

## Síntese executiva

As ideias formam um conjunto coerente: reduzir distrações na prática de flashcards, tornar o pinyin progressivamente menos presente conforme o domínio aumenta e manter observabilidade técnica discreta. A ordem recomendada é primeiro retirar os toasts repetitivos da prática, depois introduzir o pinyin adaptativo com escolha explícita do estudante e, por último, tornar a telemetria autenticada mais facilmente consultável. Nenhuma dessas iniciativas exige alterar SRS, captura, tradução ou os contratos atuais de leitura.

| Prioridade | Iniciativa | Impacto esperado | Risco | Decisão sugerida |
|---|---|---|---|---|
| 1 | Feedback discreto nos flashcards | Mantém ritmo de resposta e reduz poluição visual | Baixo | Próxima melhoria de experiência. |
| 2 | Pinyin adaptativo por domínio | Incentiva leitura de hanzi sem retirar autonomia | Médio | Implementar por etapas, após definição dos gestos móveis. |
| 3 | Resumo local de telemetria | Permite comparar rotas autenticadas com números reais | Baixo | Diagnóstico opcional; não bloqueia o produto. |

## Situação atual confirmada

Na prática livre, toda resposta dispara uma confirmação visual de sucesso. Na revisão agendada, a resposta também mostra sucesso depois de a agenda ser atualizada. Em ambos os casos, o cartão já avança e a barra de progresso muda; portanto, a confirmação é duplicada em uma interação frequente. Os erros de persistência, ao contrário, são exceções relevantes e devem continuar usando notificação visível.

O leitor possui pinyin pré-tokenizado por caractere, o status SRS de cada palavra e uma preferência persistida de visibilidade simples (`pinyinVisible`). Os caracteres conhecidos também já recebem uma classificação visual. Isso permite construir um primeiro modo adaptativo sem recalcular pinyin nem alterar a estrutura do texto. Uma preferência de três níveis, porém, exigirá uma evolução controlada do contrato de preferências.

## Proposta de feedback para flashcards

| Evento | Feedback proposto | Regra |
|---|---|---|
| Lembrei fácil / lembrei difícil | Nenhum toast; avançar cartão normalmente | A progressão é a confirmação primária. |
| Não lembrei / repetir | Nenhum toast; pista breve próxima ao progresso, somente enquanto o próximo cartão entra | Comunica o retorno sem interromper o estudo. |
| Falha ao salvar revisão agendada | Toast de erro persistente | A ação não foi concluída e exige atenção. |
| Término de sessão | Tela de conclusão e som já existentes | É um marco de sessão, não uma repetição por cartão. |

O estado compacto próximo ao progresso deve ter `aria-live="polite"`, mas não deve competir visualmente com o cartão. A revisão agendada continuará avançando somente depois de confirmar a mutação; a prática livre continua imediata. Os testes devem comprovar que respostas normais não chamam toast de sucesso, que falhas continuam visíveis e que o cartão/progresso avançam corretamente.

## Proposta de pinyin adaptativo

### Modelo de escolha do estudante

| Opção | Regra | Uso recomendado |
|---|---|---|
| **Sempre visível** | Equivale ao comportamento atual. | Leitura inicial, textos difíceis ou consulta rápida. |
| **Adaptativo** | Exibe pinyin para vocabulário novo ou em aprendizagem; oculta o apoio das palavras consolidadas. | Opção padrão pedagógica sugerida. |
| **Sob demanda** | Oculta pinyin, revelando-o temporariamente por interação acessível. | Prática de reconhecimento mais ativa. |

O estudante deve poder trocar de modo a qualquer momento no painel de ajustes. A preferência legada `pinyinVisible` precisa ser migrada de modo conservador: `true` torna-se **Sempre visível** e `false` torna-se **Sob demanda**. A opção **Adaptativo** passa a existir somente após a atualização, sem surpreender quem já definiu sua preferência.

### Regra adaptativa segura

O pinyin deve permanecer visível quando o caractere fizer parte de qualquer palavra contextual ainda não consolidada ou não estiver associado a uma palavra do caderno. Se uma palavra composta, como `你好`, estiver em aprendizagem, ambos os caracteres continuam apoiados mesmo que um deles também apareça isoladamente em uma palavra consolidada. Essa regra é conservadora e evita remover ajuda cedo demais.

O mapa visual atual usa o maior box observado por caractere, o que é adequado para o marcador de domínio, mas não é suficiente para ocultar pinyin de forma pedagógica. A futura implementação deve derivar uma segunda informação de suporte: **há ao menos uma ocorrência contextual não consolidada?**. Essa separação preserva os indicadores atuais e evita que um caractere seja considerado pronto apenas porque aparece em outro vocábulo avançado.

### Interação e acessibilidade

No desktop, hover e foco de teclado podem revelar pinyin temporariamente em modo Sob demanda. Em mobile, toque simples não deve ser reutilizado porque já participa de seleção e captura. A alternativa mais segura é um gesto dedicado de pressionar e segurar para revelar, com cancelamento do clique subsequente, ou um controle explícito de revelação no leitor. A escolha deve ser prototipada antes de implementação para evitar conflito com seleção por intervalo, leitor de tela e rolagem.

| Ambiente | Revelação segura | Proteção obrigatória |
|---|---|---|
| Desktop | Hover e foco de teclado no hanzi | Enter/Espaço seguem a seleção atual; foco anuncia a consulta. |
| Mobile | Pressionar e segurar ou controle explícito | Não disparar captura, seleção ou scroll acidental. |
| Modo captura | Pinyin segue a preferência, sem gesto extra sobre o hanzi | A seleção de caractere/range permanece prioritária. |

## Telemetria opcional

A instrumentação atual já produz caminho tRPC, duração, status e `content-length` quando existe; não inclui parâmetros nem conteúdo de estudo. Ela registra marcas de desempenho e, em desenvolvimento, mensagens no console. Para tornar a comparação autenticada prática, uma etapa futura pode adicionar um resumo local e temporário por rota, contendo quantidade de chamadas, média, pior duração e tamanho disponível. Esse resumo deve continuar sem envio externo, sem persistência de conteúdo e sem alterar consultas.

Como o aplicativo está funcional e a P3 foi validada, a telemetria é útil para orientar decisões, mas não deve adiar melhorias de aprendizagem. A recomendação é coletar uma sessão normal somente quando for conveniente ou antes de uma mudança relevante no modelo de leitura.

## Escopo e validação antes de implementar

O primeiro pacote implementável deve limitar-se a dois blocos independentes: política sem toast para respostas normais de flashcard e preferência de pinyin com os três níveis descritos. A telemetria pode permanecer como uma tarefa técnica separada. Não há justificativa para alterar banco, SRS ou índices antes de aprovar o desenho da preferência e a interação mobile.

| Área | Critérios mínimos de aceite |
|---|---|
| Flashcards | Nenhum toast de sucesso por resposta; erros preservados; fila, repetição e agenda corretas. |
| Pinyin adaptativo | Sempre/Adaptativo/Sob demanda funcionam; palavras novas mantêm apoio; consolidadas podem ocultar; preferência persiste. |
| Acessibilidade | Teclado, foco, leitor de tela, captura e mobile não entram em conflito. |
| Regressão | Captura, cadastro, tradução por sentença, conclusão, SRS, scroll e responsividade permanecem funcionais. |

## Decisão pendente

Antes de escrever código, é necessário confirmar dois detalhes de produto: se o modo **Adaptativo** deve ser a nova opção sugerida ou apenas uma escolha manual, e se no mobile a revelação Sob demanda deve usar pressionar e segurar ou um controle explícito. As demais mudanças podem seguir de forma incremental e reversível.

## Backlog posterior: prática agendada adicional

> **Não implementado nesta etapa.** A ideia será avaliada depois de a experiência de pinyin estar consolidada.

Após concluir as palavras vencidas do dia, o estudante poderá iniciar uma **prática agendada adicional**. Diferentemente da prática livre, suas respostas usarão o mesmo agendamento SRS e atualizarão as estatísticas. A entrada deverá ser claramente separada da prática livre, com um aviso de que a agenda será modificada.

Antes de implementar, será necessário definir a fonte da fila adicional — por exemplo, palavras em aprendizagem ou as próximas palavras da agenda — e a proteção contra reagendamento excessivo da mesma palavra em uma única sessão. O fluxo deve manter a revisão vencida como opção prioritária, preservar a prática livre sem persistência e cobrir repetição, estatísticas, constância e falhas de gravação com testes próprios.
