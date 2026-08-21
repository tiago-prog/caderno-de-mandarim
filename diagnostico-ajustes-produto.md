# Diagnóstico de ajustes de produto

## Direção geral

A reconstrução já acertou a base do produto: o leitor é a experiência central, o vocabulário é persistido, o pinyin está corretamente ligado a cada hanzi e a estética editorial tornou a interface mais clara. O feedback aponta agora para uma segunda camada de refinamento: **reduzir densidade onde há excesso de informação, revelar intenção antes de iniciar uma ação e tornar estados importantes visíveis e reversíveis**.

| Área | Diagnóstico | Ajuste a aplicar | Resultado esperado |
|---|---|---|---|
| Dashboard | O card de leitura ocupa espaço demais ao reproduzir muito texto. | Mostrar apenas um trecho curto, com reticências, status e CTA de continuidade. | O dashboard volta a ser uma visão rápida, não uma segunda tela de leitura. |
| Progresso SRS | “Caixas” não traduzem seu significado pedagógico. | Agrupar por **Dominado** (caixas 4–5), **Em progresso** (3), **Aprendendo** (2) e **Desconhecido** (1), com legenda curta. | O usuário entende imediatamente o estágio do vocabulário. |
| Revisão | A sessão começa cedo demais, sem apresentar contexto ou escolha. | Criar uma tela de entrada com estatísticas e dois modos de prática. | A revisão se torna intencional, previsível e mais próxima do fluxo original. |
| Tradução do leitor | A separação automática por pontuação não garante que chinês e português tenham o mesmo número de segmentos. | Introduzir segmentos de tradução por sentença no modelo de texto, com edição explícita no formulário. | Cada sentença chinesa recebe exatamente a sua tradução, sem lacunas ou deslocamentos. |
| Conclusão de leitura | O estado é persistido, mas não é comunicado na própria leitura. | Exibir selo de texto concluído, data e botão **Desconcluir**. | O estado é visível, confirmado e reversível. |
| Movimento | Trocas de tela e mudanças de estado parecem instantâneas. | Aplicar transição curta de opacidade e deslocamento, respeitando redução de movimento. | A interface fica mais fluida sem prejudicar foco ou desempenho. |
| Login | A proteção de sessão funciona, mas precisa de presença de produto. | Tratar o acesso como página de boas-vindas editorial, com explicação curta do que será protegido. | O primeiro contato passa a pertencer ao mesmo sistema visual. |

## Dashboard

Os cards **Revisão de hoje**, **Constância** e **Palavras** estão adequados e devem ser preservados. O card de leitura, por sua vez, precisa ser mais compacto: título, estado da leitura, uma única prévia limitada a duas linhas, reticências e o botão **Continuar leitura**. O texto integral permanece exclusivamente no leitor.

O gráfico de caixas deve deixar de expor a mecânica interna do SRS. A nova leitura será baseada nos quatro estados abaixo.

| Estado exibido | Boxes SRS correspondentes | Mensagem curta |
|---|---:|---|
| Desconhecido | 1 | Acabou de entrar no caderno. |
| Aprendendo | 2 | Ainda precisa de encontros frequentes. |
| Em progresso | 3 | Já começa a se firmar. |
| Dominado | 4–5 | Pode ser revisto em intervalos maiores. |

## Revisão

A página de revisão deve iniciar como uma **central de escolha**, não como um flashcard. Ela apresentará quantidade vencida, sequência atual, total de revisões e uma leitura simples da distribuição do vocabulário. Abaixo, haverá duas opções claras.

| Modo | Fila | Atualiza agenda SRS | Atualiza streak e estatísticas |
|---|---|---:|---:|
| **Revisar agenda** | Apenas palavras vencidas, até o limite diário. | Sim | Sim |
| **Prática livre** | Palavras escolhidas aleatoriamente ou por filtro. | Não | Não |

O flashcard aparece somente após a escolha. Na prática livre, os botões podem usar linguagem de treino — por exemplo, **ver resposta**, **próxima palavra** e **repetir** — evitando sugerir que haverá alteração no banco.

## Leitor, tradução e conclusão

O leitor deve conservar sua estrutura atual. A correção crítica é de dados: uma tradução textual única não é suficiente para garantir pareamento. O modelo passará a armazenar uma coleção de segmentos, por exemplo `[{ original: "…", translation: "…" }]`, ou uma lista de traduções indexada pela sentença chinesa. O formulário de texto mostrará uma linha editável por sentença, permitindo revisar a correspondência antes de salvar.

Quando o usuário concluir um texto, o leitor precisa oferecer confirmação contextual, sem deslocar a leitura. O rodapé passará a mostrar um selo editorial de conclusão e a ação muda de **Concluir leitura** para **Desconcluir**. Desconcluir retorna o estado para **Em leitura** e limpa a data de conclusão, mantendo a ação reversível.

## Animações e login

As animações devem ser discretas: uma entrada de página entre 140 e 180 ms, combinando `opacity` com um deslocamento vertical máximo de 6 px; drawers, modais e bottom sheets podem usar até 220 ms. Ações repetitivas, como navegação por teclado e mudança de flashcard, permanecem instantâneas. Todas as transições não essenciais ficam desativadas em `prefers-reduced-motion`.

A página de autenticação será tratada como a porta de entrada do Caderno: marca, frase curta sobre proteger textos e progresso, e CTA único para iniciar o OAuth existente. Não será criada uma autenticação paralela nem haverá alteração dos contratos de sessão atuais.

## Ordem recomendada de implementação

1. Atualizar o contrato de segmentos de tradução e os estados reversíveis de leitura.
2. Construir a central de revisão e separar prática livre de revisão agendada.
3. Simplificar o dashboard e substituir as caixas por categorias pedagógicas.
4. Aplicar as transições e finalizar a tela de acesso.
5. Testar persistência, reversão de conclusão, prática livre e responsividade.
