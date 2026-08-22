# Auditoria e preparação para otimização

> **Estado:** análise e preparação. Nenhuma alteração de comportamento, dados ou arquitetura de produção foi aplicada neste documento.

## Objetivo e limites

Esta auditoria prepara uma otimização incremental do **生词本**, mantendo a experiência validada de leitura, captura, SRS, logout, diálogos portalizados e notificações. A prioridade é reduzir trabalho e transferência desnecessários, sem antecipar mudanças que dependam de métricas ainda não observadas em sessão autenticada.

| Área | Pergunta de desempenho | Critério de decisão |
|---|---|---|
| Entrega inicial | Quanto código e estilo chegam antes de o usuário abrir uma rota? | Separar somente rotas ou dependências que não sejam necessárias à primeira tela. |
| Dados | O cliente recebe mais conteúdo do que a tela atual usa? | Criar modelos de leitura menores antes de alterar entidades ou regras de SRS. |
| Cache | Uma mutação invalida mais dados do que o fluxo exige? | Preferir atualização local ou invalidação dirigida quando houver regressão mensurável. |
| Leitor | Seleção, captura ou preferência recalcula conteúdo por caractere? | Memorizar apenas derivações que apareçam no perfil de renderização. |
| Banco | Consultas por usuário preservam índices compostos adequados? | Manter os índices existentes e acrescentar novos somente após `EXPLAIN` com volume representativo. |

## Linha de base de entrega

O build de produção atual produz um único artefato principal de JavaScript e um único de CSS. Os valores abaixo foram medidos localmente após o build da versão validada.

| Artefato | Tamanho bruto | Tamanho gzip | Observação |
|---|---:|---:|---|
| JavaScript principal | 1.133.765 B | 360.926 B | Todas as rotas principais entram pela importação estática de `App.tsx`. |
| CSS principal | 170.407 B | 29.732 B | Estilos globais e das rotas compartilham o mesmo arquivo. |
| HTML inicial | 367.909 B | 104.963 B | Inclui runtime injetado pela plataforma; não deve ser alterado pela aplicação sem uma análise específica da infraestrutura. |
| Total de `dist/public` | 1.697.306 B | — | Referência para comparar reduções futuras, não uma meta isolada. |

## Métricas que orientarão decisões

A próxima implementação só deve avançar com uma hipótese, uma métrica e uma reversão clara. Os indicadores propostos são:

| Métrica | Como coletar | Meta inicial de comparação |
|---|---|---|
| Transferência por rota | Network panel em sessão autenticada, cache frio e quente | Reduzir o custo inicial do dashboard sem atrasar a entrada no leitor. |
| Resposta tRPC | Duração de `learning.bootstrap` e consultas específicas | Separar leituras quando a resposta ou a renderização crescer com a biblioteca. |
| Trabalho de renderização | React Profiler no leitor com textos curtos e longos | Evitar recomputar pinyin ou listas completas ao selecionar um único caractere. |
| Consultas SQL | `EXPLAIN` e duração com volume representativo | Proteger os filtros por `userId`, vencimento e ordenação. |
| Regressão funcional | Vitest, build, validação desktop/mobile | Nenhuma otimização é aceita se reduzir a consistência da captura ou do SRS. |

## Limitação de observabilidade atual

Os logs disponíveis nesta sessão registram tentativas não autenticadas do ambiente de análise; eles não representam a latência percebida pelo usuário autenticado. Portanto, esta auditoria diferencia **achados estruturais** de **hipóteses que exigem medição em uma sessão real**. A instrumentação leve de timings e de tamanho de payload deve preceder qualquer alteração de banco ou de cache em larga escala.

## Achados estruturais

### 1. O bundle inicial agrega todas as rotas principais

`App.tsx` importa estaticamente Dashboard, Palavras, Textos, Revisão e Leitor. Com isso, dependências específicas de leitura, como `pinyin-pro`, e o código das telas de edição e revisão entram no mesmo artefato carregado para a primeira rota. O build confirma apenas um arquivo JavaScript principal acima de 1 MB bruto.

**Oportunidade:** usar `React.lazy` e `Suspense` para dividir rotas, começando por Leitor e Revisão. Essa mudança é local ao roteamento, tem reversão simples e não altera os contratos de dados.

### 2. `learning.bootstrap` é um modelo de leitura amplo e compartilhado

Cinco telas consultam `learning.bootstrap`. A procedure carrega todas as palavras, todos os textos — incluindo `original`, pinyin e traduções — todas as pendências e preferências; em seguida normaliza os segmentos de cada texto em memória. A mesma resposta é suficiente para o leitor, mas excede as necessidades do dashboard, de Palavras e de Textos.

**Oportunidade:** evoluir por etapas para consultas de leitura específicas: `dashboard`, `words.list`, `texts.list` com prévias e `reader.byId`. O bootstrap pode permanecer temporariamente para não expandir o escopo de regressão.

### 3. Mutações disparam invalidações amplas do bootstrap

Há 11 chamadas de `learning.bootstrap.invalidate()` distribuídas entre páginas e componentes. A invalidação é correta para consistência, mas pode buscar e reconciliar todas as coleções após uma alteração local, como descartar uma captura ou concluir uma leitura.

**Oportunidade:** após separar os modelos de leitura, substituir gradualmente invalidações globais por atualização otimista ou invalidação dirigida. Antes disso, definir `staleTime` e uma política explícita de refetch no `QueryClient` reduz refetches por montagem/foco sem comprometer mutações que já invalidam a fonte de verdade.

### 4. O leitor recalcula dados em granularidade de caractere

`ReaderDocument` percorre cada sentença e cada caractere em toda renderização, chama `pinyin()` durante o JSX e cria handlers por elemento. `Reader.tsx` também filtra o vocabulário completo pelo texto e novamente pela sentença ativa com `source.includes(word.hanzi)`.

**Oportunidade:** pré-calcular tokens com pinyin por texto e indexar o vocabulário por hanzi/trecho em `useMemo`, preservando o DOM e a acessibilidade atuais. Essa é uma otimização de segunda etapa: seu benefício depende do tamanho dos textos e da biblioteca de cada usuário.

### 5. Os índices prioritários já cobrem os caminhos quentes conhecidos

O schema possui índices compostos para `words(userId, nextReviewAt)`, `texts(userId, updatedAt)`, `pendingCaptures(userId, createdAt)` e `reviews(userId, reviewedAt)`. A inspeção de planos das três consultas principais retornou operações de faixa/lookup indexadas, sem evidência de varredura integral no cenário consultado.

**Conclusão:** não há justificativa atual para uma migração de índice. O foco deve permanecer na forma do payload e no trabalho do cliente. Novos índices exigem medição com volume representativo e `EXPLAIN` completo.

## Observação sobre a entrega de HTML

O HTML produzido contém runtime injetado pela plataforma, responsável por grande parte do seu tamanho bruto. Ele fica fora do escopo de alterações do aplicativo. A primeira rodada deve, portanto, concentrar-se nos recursos controlados pelo projeto: divisão de rotas, payloads tRPC e cache.

## Priorização recomendada

| Prioridade | Intervenção | Impacto esperado | Risco | Dependência | Decisão |
|---|---|---|---|---|---|
| P0 | Instrumentar tamanho de payload e duração das consultas autenticadas | Habilita decisões baseadas em uso real | Baixo | Sessão de teste autenticada | Executar antes de mudanças estruturais. |
| P1 | Dividir rotas com `React.lazy` | Reduz o JavaScript inicial do dashboard e de telas simples | Baixo | Comparar build antes/depois | Primeiro candidato de implementação. |
| P1 | Política explícita de `staleTime` e refetch | Reduz requisições repetidas sem alterar dados | Baixo | Definir comportamento de atualização por rota | Implementar junto com telemetria leve. |
| P2 | Substituir bootstrap amplo por modelos de leitura específicos | Reduz payload e parsing em bibliotecas maiores | Médio | Contratos tRPC e cobertura de mutações | Fazer de forma incremental, com compatibilidade temporária. |
| P2 | Atualização de cache dirigida por mutação | Reduz recarregamento de coleções inteiras | Médio | Modelos de leitura separados | Aplicar fluxo a fluxo, começando por pendências. |
| P3 | Memoizar tokens de leitura e indexar vocabulário contextual | Melhora seleção e painel em textos longos | Médio | Perfil de renderização com dados reais | Só realizar se o Profiler confirmar custo perceptível. |
| P4 | Criar ou alterar índices SQL | Incerto no volume atual | Alto | `EXPLAIN` e dados representativos | Não executar agora. |

### Sequência segura

1. **Observar:** adicionar medição discreta de duração e bytes das respostas tRPC em sessão autenticada, sem registrar conteúdo de estudo.
2. **Entregar rapidamente:** aplicar divisão de rotas e uma política de cache explícita; comparar o tamanho gzip e a quantidade de chamadas antes e depois.
3. **Reestruturar com evidência:** introduzir endpoints específicos apenas quando o bootstrap mostrar crescimento de payload ou tempo de renderização.
4. **Especializar o leitor:** somente após perfil de textos longos, evitar otimizações que aumentem a complexidade da captura sem benefício comprovado.

### Itens explicitamente adiados

Não é recomendado agora alterar o esquema do banco, criar índices novos, remover o bootstrap nem introduzir cache persistente no navegador. Essas mudanças têm maior custo de reversão e ainda não possuem evidência suficiente de um gargalo em produção autenticada.

## Plano de implementação proposto

| Etapa | Mudança limitada | Proteções obrigatórias | Resultado esperado |
|---|---|---|---|
| 0 — observabilidade | Registrar duração, status e tamanho aproximado das respostas tRPC, sem conteúdo do usuário. | Opt-in para diagnóstico, remoção simples e ausência de dados de estudo nos logs. | Linha de base autenticada por rota. |
| 1 — entrega | Carregar Dashboard inicialmente e tornar Leitor, Revisão, Textos e Palavras rotas lazy com fallback editorial. | Testes de rotas, foco, autenticação e comparação de bundle gzip. | Menor JavaScript na primeira visita ao dashboard. |
| 2 — cache | Definir `staleTime` por leitura e preservar invalidações após mutações críticas. | Testar criação, atualização, captura, revisão e logout. | Menos refetches redundantes, sem dados desatualizados após ação. |
| 3 — modelos de leitura | Introduzir uma query pequena para dashboard e listas com prévias; manter bootstrap como compatibilidade durante a transição. | Contratos tRPC tipados, testes de payload e rollback por rota. | Menos transferência e parsing fora do leitor. |
| 4 — leitor | Pré-tokenizar pinyin e memorizar vocabulário contextual somente se o Profiler demonstrar trabalho excessivo. | Comparar seleção, captura, pinyin ligado/desligado e acessibilidade de teclado. | Interações estáveis em textos e bibliotecas maiores. |

## Estratégia de validação por etapa

Toda etapa deve executar `pnpm check`, `pnpm test` e `pnpm build`. Além disso, serão comparados os tamanhos gzip do JavaScript e CSS antes/depois, as requisições autenticadas em cache frio e quente e os fluxos móveis previamente validados: abrir os dois formulários com teclado, capturar palavra, concluir leitura, avaliar flashcard e encerrar sessão.

Uma etapa será revertida se aumentar a transferência inicial, introduzir repetição de requisições, atrasar a navegação ou alterar o resultado funcional de uma mutação. A aprovação para a primeira implementação deve ser explícita, pois a solicitação atual se limita à análise e preparação.

## Contrato de compatibilidade da segunda etapa

A segunda etapa preserva `learning.bootstrap` durante toda a migração para assegurar reversão imediata. Os novos modelos de leitura são estritamente aditivos e cada tela passa a consultar somente seu contrato: `dashboard`, `texts.list`, `words.list`, `reader.byId` e `review.summary`. As mutações, seus formatos de retorno e as regras de SRS não serão alterados.

| Tela | Contrato novo | Não recebe mais |
|---|---|---|
| Início | resumo, palavras recentes e texto em foco | biblioteca completa de textos e pendências |
| Textos | textos do usuário | palavras, pendências e preferências |
| Palavras | palavras e pendências | textos, preferências e estatísticas gerais |
| Leitor | texto solicitado, vocabulário contextual, pendências e preferências | textos não abertos e palavras fora do contexto |
| Revisão | palavras para treino livre e resumo de agenda | textos, pendências e preferências |

Cada mutação atualizará primeiro a leitura diretamente afetada; invalidações de outros modelos só ocorrerão quando sua projeção também mudar. Enquanto houver qualquer ambiguidade de cache, `bootstrap` continuará disponível como rota de retorno.

## Resultado da primeira etapa aprovada

Foram implementadas três mudanças de baixo risco: telemetria local e sem conteúdo das chamadas tRPC, política explícita de cache e carregamento preguiçoso de Textos, Palavras, Revisão e Leitor. As rotas mantêm fallback com status acessível durante o carregamento.

| Medida do JavaScript inicial | Antes | Depois | Variação |
|---|---:|---:|---:|
| Bruto | 1.133.765 B | 1.019.410 B | -114.355 B (-10,08%) |
| Gzip | 360.926 B | 346.162 B | -14.764 B (-4,09%) |

O código removido do carregamento inicial passa a ser solicitado somente com a rota correspondente: Reader (8.803 B gzip), Review (4.000 B), Words (3.324 B) e Texts (2.992 B). O JavaScript total do produto não é a métrica primária desta etapa, pois parte do código foi deslocada para navegação posterior; a redução confirmada é no custo do dashboard inicial.

Os testes de tipos, a suíte completa (**75 testes**) e o build concluíram com sucesso após a mudança. A cobertura pós-otimização agora carrega os módulos lazy de Reader, Review, Texts e Words e exercita em interação os cadastros de palavra/texto, a avaliação agendada, a captura e a conclusão de leitura com a camada tRPC mockada. A telemetria passa a registrar apenas caminho tRPC, duração, status e `content-length` quando disponível; nenhum parâmetro de consulta ou conteúdo de estudo é incluído. A aferição de timings percebidos continua dependente de uma sessão autenticada de uso real.

## Resultado da segunda etapa aprovada

Foram adicionados modelos de leitura específicos para dashboard, Textos, Palavras, Revisão e Leitor. `learning.bootstrap` foi preservado como contrato de compatibilidade, mas as telas migradas não o consultam mais. O Leitor agora recebe apenas o texto aberto e vocabulário que ocorre nele; dashboard e listas deixam de receber coleções sem relação com a tela atual. As mutações passaram a invalidar somente as projeções afetadas, e a captura otimista atualiza o cache do leitor em foco.

| Evidência | Resultado |
|---|---|
| Contratos tRPC | Dashboard, listas, revisão e leitor cobertos por procedures independentes e testes de mapeamento. |
| Estados de interface | Loading, erro e retry exercitados em renderização para as cinco telas migradas. |
| Cache | Não restaram invalidações de `bootstrap` nas telas migradas; a captura mantém reversão no contexto do leitor atual. |
| Regressão técnica | `pnpm check`, build e **85 testes** concluídos com sucesso. |

Esta etapa otimiza transferência de dados por rota, não o bundle JavaScript inicial. A tentativa de medir agregados diretamente no banco não retornou colunas confiáveis devido a um aviso da ferramenta de consulta; portanto, nenhuma redução percentual de payload foi declarada. A telemetria já adicionada deve fornecer os bytes e tempos reais em uma sessão autenticada antes de qualquer mudança adicional de banco ou de renderização do leitor.

## Preparação da terceira etapa: leitor

A terceira etapa preserva o HTML, as ações de captura e os contratos de acessibilidade do leitor. A linha de base será obtida com o próprio texto carregado, sem registrar caracteres, palavras ou traduções. Serão comparados apenas contadores e durações de derivação.

| Cenário | Sinal observado | Limite para intervir | Proteção |
|---|---|---|---|
| Texto curto | Caracteres CJK processados e buscas de vocabulário por renderização | Repetição de derivação ao alterar painel, seleção ou preferência | Não alterar o DOM de ruby nem os índices de seleção. |
| Texto longo | Pinyin recalculado por caractere e candidatos de vocabulário examinados por linha ativa | Crescimento proporcional a cada renderização, não apenas à troca de texto | Não pré-computar conteúdo fora do ciclo de vida do texto aberto. |
| Captura e teclado | Intervalos, pinyin do trecho e acessibilidade de tecla | Qualquer divergência de caractere, faixa ou rótulo | Manter testes de captura, seleção e foco como bloqueio de publicação. |

A intervenção aprovada, se os contadores confirmarem repetição, é limitada a tokenizar cada linha uma vez por texto e reduzir os candidatos de vocabulário antes da comparação final por trecho. A comparação semântica `source.includes(word.hanzi)` permanecerá como filtro final; assim, uma indexação não poderá exibir uma palavra cuja sequência completa não ocorra na sentença.

### Linha de base estrutural confirmada

A função de perfil confirma dois trabalhos repetidos no desenho atual: pinyin é derivado uma vez por caractere CJK a cada renderização do documento, e a lista completa de palavras é percorrida uma vez para o texto completo mais uma vez a cada troca de linha ativa. Em um cenário sintético de duas linhas, seis caracteres CJK e doze palavras, isso equivale a seis derivações de pinyin e 36 comparações de vocabulário por renderização relevante. O resultado justifica tokenizar por texto e reduzir candidatos antes do filtro semântico final.

O leitor agora registra, somente em desenvolvimento, os contadores efetivamente usados pela renderização em `window.__readerDiagnostics`; o teste de interação observou quatro caracteres CJK, quatro derivações de pinyin e três comparações contextuais no primeiro render do leitor. O próprio `ReaderDocument` também registra seus contadores em `window.__readerDocumentDiagnostics`.

O cenário longo foi então observado no fluxo completo do `Reader`: 180 linhas renderizadas, 1.080 caracteres CJK e 40 palavras no contrato contextual produziram, no mesmo render, 1.080 derivações de pinyin no documento e 40 comparações contextuais no contêiner antes da seleção de uma sentença. A linha de base analítica complementar, que inclui a troca de cada uma das 180 sentenças ativas, estabelece até 7.240 comparações no desenho anterior. Esses valores não incluem conteúdo de estudo e confirmam que a otimização é justificada para textos longos.

### Resultado da terceira etapa

O documento agora recebe tokens `{ character, pinyin }` preparados quando `text.original` muda. Assim, o `ReaderDocument` não importa nem chama `pinyin-pro` dentro do loop JSX: a derivação permanece com custo inicial de uma vez por texto, enquanto o diagnóstico por renderização passou de **1.080 para 0** buscas de pinyin no cenário de 180 linhas. Alterar pinyin, painel, seleção ou sentença ativa não retokeniza o texto.

O vocabulário contextual passou a usar um índice local por caractere CJK. O índice mantém a ordem original, deduplica por `id` e conserva `source.includes(word.hanzi)` como confirmação final, protegendo palavras de um e múltiplos hanzi. No cenário longo distribuído, o texto inteiro examina 40 candidatos no carregamento; ao ativar uma linha, examina somente 7 candidatos, em vez de percorrer novamente todas as 40 palavras. No percurso analítico de abertura mais 180 linhas ativas, isso reduz as comparações de 7.240 para 1.240, uma redução de **82,87%**, sem registrar conteúdo de estudo.

Os diagnósticos locais em desenvolvimento agora registram somente contadores: `pinyinLookupsPerRender` é zero no documento tokenizado e `contextualWordComparisons` representa apenas os candidatos efetivamente derivados naquele render. Foram incluídos testes de equivalência semântica para palavras simples e compostas, ordem e deduplicação por identificador, alternância de pinyin, tradução por sentença, teclado por Enter/Espaço, captura e conclusão. `pnpm check`, `pnpm test` (**95 testes**) e `pnpm build` concluíram com sucesso.

Após a publicação, o usuário confirmou os fluxos testados como totalmente funcionais. A medição numérica autenticada de payload e duração da segunda etapa continua explicitamente separada, pois não foram coletados valores de telemetria para declará-la concluída.
