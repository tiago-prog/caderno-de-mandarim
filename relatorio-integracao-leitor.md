# Relatório de análise de integração do leitor

## Resumo executivo

A análise confirma que o `leitor.html` original é principalmente um **shell de montagem**. Ele define regiões, IDs, classes e pontos de entrada para que o JavaScript injete título, texto, pinyin, vocabulário, traduções, progresso, estados de seleção, captura e cadastro. Grande parte do que aparece no produto final não está escrita diretamente no HTML enviado: depende dos arquivos JavaScript referenciados e dos dados retornados pelo back-end.

A versão renovada já reproduz bem a hierarquia visual e os fluxos principais, mas ainda não deve ser considerada um substituto drop-in do aplicativo original. Ela contém dados de demonstração, estados React locais e apenas parte dos IDs originais. Para integração real, o caminho correto é manter o visual renovado e introduzir uma **camada de adaptação entre o contrato do back-end original e os componentes visuais**, preservando IDs e eventos importantes.

> **Conclusão principal:** não é necessário voltar ao CSS antigo, mas é necessário reaproximar a estrutura funcional da versão original antes de conectar o leitor ao projeto real.

## 1. Materiais analisados

| Material | Papel identificado | Observação de integração |
|---|---|---|
| `reference/leitor.html` | Estrutura base do leitor | Define IDs, abas, overlays, modal de cadastro, áudio e scripts externos. |
| `reference/_app.scss` | Camada global do aplicativo | Reúne/resetta estilos globais e importa a identidade visual. |
| `reference/_reset.scss` | Reset visual | O arquivo está praticamente vazio no anexo; o reset efetivo aparece nos tokens/base. |
| `reference/base/base/_tokens.scss` | Tokens de cor, tipografia e superfícies | É a fonte mais importante da identidade original: papel, tinta, jade, selo e fontes. |
| `reference/reader/reader/*.scss` | Estados e regiões específicas do leitor | Contém regras para painel, progresso, captura, seleção, quick-add, mobile e vocabulário. |
| `reference/ui/ui/*.scss` | Componentes compartilhados | Inclui fonética, ajuda, avatar, sidebar mobile e pendências. |
| `reader.zip`, `base.zip`, `ui.zip` | Pacotes SCSS enviados | Não contêm os JavaScript citados pelo HTML. |
| `leitor-renovado/client/src/pages/Home.tsx` | Implementação atual da prévia | Usa dados locais de demonstração; ainda precisa de adapter para o back-end. |

## 2. O que o HTML original realmente estabelece

O HTML original organiza o leitor em cinco zonas principais. A primeira é a topbar, com retorno, título, metadados, captura, edição e menu de ações. A segunda é a barra secundária, com pinyin e status. A terceira é a barra de vocabulário e captura. A quarta é o corpo de leitura com coluna textual e painel lateral. A quinta é composta pelos overlays e bottom sheets usados em seleção mobile e cadastro rápido.

A estrutura mais importante não é apenas visual. Os IDs funcionam como uma API do DOM para os controladores JavaScript. O original referencia `reader-title`, `reader-meta`, `reader-body`, `reader-panel`, `rp-vocab-bar`, `rp-capture-bar`, `rp-reading-status-bar`, `rp-tab-translation`, `rp-tab-progress`, `rp-tab-settings`, os controles `rfs-*`, o modal `quick-add-overlay`, a folha `sel-sheet` e seus botões de ação.

| Área | IDs originais relevantes | O que provavelmente recebe dados ou estado |
|---|---|---|
| Cabeçalho | `reader-title`, `reader-meta` | Título, nível, metadados, idioma e informações do texto. |
| Texto | `reader-body` | Linhas, caracteres, `ruby`, pinyin, traduções e marcações de vocabulário. |
| Vocabulário | `rp-vocab-bar`, `rp-tab-progress` | Totais e listas separadas por dominada, aprendendo e desconhecida. |
| Tradução | `rp-tab-translation` | Cartão da palavra, frases traduzidas, sentença destacada e estados vazios. |
| Ajustes | `rp-tab-settings`, `settings-pinyin-toggle`, `rfs-*` | Visibilidade de pinyin e tamanhos de hanzi, pinyin e tradução. |
| Captura | `reader-capture-btn`, `rp-capture-bar` | Ativação do modo de seleção, âncora, range e ações de marcação. |
| Seleção mobile | `sel-sheet`, `sel-sheet-*`, `sel-sheet-overlay` | Ouvir, copiar, marcar e cadastrar uma seleção. |
| Cadastro | `quick-add-overlay`, `qa-*` | Formulário preenchido com hanzi, pinyin, significado e exemplo. |
| Feedback | `toast`, `stamp-sound` | Confirmações visuais e sonoras para ações concluídas. |

## 3. O que os SCSS revelam sobre o produto real

Os SCSS mostram que o produto não é simplesmente um leitor com uma barra de progresso. Ele é um **leitor com uma camada de análise lexical**. A leitura fornece contexto, mas a unidade funcional principal é a palavra, seu estado de conhecimento e suas ações associadas.

O arquivo `_reader-progresso.scss` é especialmente importante. Ele define `rp-prog-bar` com segmentos `mastered`, `learning` e `unknown`, listas `rp-known-list` e `rp-unknown-list`, linhas com hanzi e pinyin e caixas de estado. Isso indica que a porcentagem deve ser calculada sobre conhecimento lexical, não sobre parágrafos, tempo ou avanço linear do texto.

O mesmo arquivo contém `rp-reading-status-block`, mas esse bloco deve ser tratado como um **status de leitura do documento**, não como a métrica principal do conhecimento do usuário. A observação do usuário corrige a prioridade: a interface não deve transformar esse status em “ritmo”, “sessão” ou “parágrafos concluídos”.

O `_reader-captura.scss` mostra um fluxo de seleção em duas etapas. Primeiro, o caractere ou trecho vira uma âncora (`ruby.anchor`). Depois, uma seleção de range recebe `ruby.selected`, podendo abrir um popup contextual. No desktop, o sistema usa `.sel-anchor-popup`; no mobile, usa `#sel-sheet`. Esse comportamento é mais rico do que apenas clicar em uma linha inteira.

O `_reader-quick-add.scss` e o trecho correspondente do HTML confirmam que o cadastro rápido é um fluxo de domínio: o hanzi é preenchido como somente leitura, o pinyin pode ser editado, o significado é obrigatório e a frase é opcional. Isso deve permanecer preservado na integração.

## 4. Dados que podem ser inferidos do back-end

Os anexos não contêm `ApiService.js`, `ReaderController.js`, `ReaderState.js`, `TextModel.js`, `ReaderView.js` ou `AppModel.js`; eles são apenas referenciados pelo HTML. Portanto, não é possível afirmar os nomes exatos dos endpoints, campos JSON ou payloads sem os arquivos JavaScript e os serviços reais do projeto.

Ainda assim, o contrato visual permite inferir um modelo mínimo. O leitor precisa receber um documento com título, metadados e unidades de texto. Cada unidade precisa ter hanzi, pinyin, tradução ou sentenças traduzidas e identificadores suficientes para seleção. O vocabulário precisa carregar a palavra, pinyin, significado, estado e possivelmente informações de áudio, data ou origem.

| Modelo provável | Campos mínimos sugeridos | Evidência visual |
|---|---|---|
| Documento | `id`, `title`, `meta`, `sections` ou `lines` | `reader-title`, `reader-meta`, `reader-body`. |
| Linha de texto | `id`, `hanzi`, `pinyin`, `translation`, `tokens` | `.reader-line`, ruby, pinyin e sentenças traduzidas. |
| Palavra | `id`, `hanzi`, `pinyin`, `meaning`, `status` | Cartão de vocabulário e listas do progresso. |
| Estado lexical | `mastered`, `learning`, `unknown` ou equivalente | `rp-prog-bar-seg--mastered`, `--learning`, `--unknown`. |
| Seleção | `start`, `end`, `text`, `lineId` | Âncora, range, popup e bottom sheet. |
| Cadastro | `hanzi`, `pinyin`, `meaning`, `example` | `qa-hanzi`, `qa-pinyin`, `qa-meaning`, `qa-example`. |
| Preferências | `showPinyin`, `hanziSize`, `pinyinSize`, `translationSize` | Controles `settings-pinyin-toggle` e `rfs-*`. |
| Progresso lexical | totais e contagens por estado | Barra segmentada e listas do progresso. |

A tradução bidirecional é uma possibilidade interessante, mas ela **não aparece explicitamente no HTML original fornecido**. O original possui uma aba chamada Tradução e classes como `.tr-sentence`, mas não há um controle de direção no shell enviado. Portanto, a troca chinês → português / português → chinês deve ser tratada como uma extensão compatível, não como uma obrigação do contrato original, até que o JavaScript ou a API confirmem esse comportamento.

## 5. Comparação com a versão renovada

A versão renovada acerta a linguagem visual, a leitura em coluna, o painel lateral, a transformação em bottom sheet no mobile, o cadastro rápido, o controle de pinyin, os ajustes tipográficos, a busca e a captura. Também passou a usar a porcentagem de palavras conhecidas em vez da métrica incorreta de parágrafos.

O principal desvio técnico é que o componente atual ainda concentra estado e dados dentro de `Home.tsx`. A porcentagem está fixa em `68`, as palavras são um array local e o conteúdo textual é demonstrativo. Isso é adequado para uma prévia visual, mas não para integrar diretamente com o aplicativo.

| Contrato | Original | Renovado atualmente | Avaliação |
|---|---|---|---|
| `reader-title` | Existe | Preservado | Compatível. |
| `reader-meta` | Existe | Preservado | Compatível visualmente. |
| `reader-body` | Existe e recebe conteúdo dinâmico | Existe apenas como região visual equivalente, mas sem o ID original | Precisa ser preservado. |
| `rp-vocab-bar` | Existe e recebe totais dinâmicos | Preservado | Compatível após conectar dados. |
| `rp-capture-bar` | Estado controlado por `capture-mode` e seleção | Presente, mas o range de seleção real ainda não está implementado | Precisa de adapter/event bus. |
| `rp-tab-translation` | ID explícito | Aba existe, ID não preservado | Deve ser adicionado. |
| `rp-tab-progress` | ID explícito, com contagens e listas | Aba existe, mas não possui a estrutura original de listas | Deve ser adaptado. |
| `rp-tab-settings` | ID explícito | Aba existe, mas ID não preservado | Deve ser adicionado. |
| `rfs-*` | IDs usados para controles de tamanho | Há controles equivalentes, mas sem IDs originais | Deve ser preservado. |
| `sel-sheet-*` | Fluxo mobile completo | Bottom sheet de painel existe, mas não o sheet de seleção | Precisa ser reintroduzido. |
| `quick-add-overlay` e `qa-*` | Modal e campos esperados pelo controlador | Modal visual equivalente existe, mas sem os IDs originais | Deve ser preservado. |
| Tradução bidirecional | Não comprovada no shell original | Adicionada como toggle visual | Manter como extensão opcional até validar a API. |
| Dados do back-end | Injetados pelo JavaScript original | Não conectados | Principal trabalho de integração. |

## 6. Estratégia recomendada de integração

A integração deve ser incremental e orientada por contrato. A primeira etapa é criar uma camada `ReaderAdapter` que receba o payload real do projeto e o converta para um modelo interno estável. O componente visual não deve conhecer endpoints, nomes de tabelas ou detalhes da API. Ele deve receber apenas um `ReaderViewModel` já normalizado.

Um modelo interno razoável seria composto por `ReaderDocument`, `ReaderLine`, `ReaderToken`, `VocabularyEntry`, `VocabularySummary`, `ReaderPreferences` e `SelectionState`. O adapter faria a tradução dos nomes reais do back-end para esses nomes internos e também converteria estados diferentes, caso o projeto use valores como `known`, `learning`, `new` ou códigos numéricos.

A segunda etapa é preservar os IDs originais nos elementos que o controlador existente ainda possa consultar. Mesmo usando React, IDs como `reader-body`, `rp-tab-translation`, `rp-tab-progress`, `rp-tab-settings`, `quick-add-overlay`, `qa-hanzi`, `qa-pinyin`, `qa-meaning`, `qa-example`, `sel-sheet` e `rp-capture-bar` devem continuar disponíveis enquanto a migração não for concluída.

A terceira etapa é separar eventos visuais de ações de domínio. Por exemplo, clicar em “Marcar” deve disparar uma ação `onMarkVocabulary(selection)`, e não apenas alterar um booleano local. O adapter ou controller original poderá então chamar a API, atualizar o estado global e devolver o novo status à interface.

A quarta etapa é migrar a seleção real de caracteres. O original não parece depender apenas de seleção de parágrafo; ele possui âncora, range, ruby e popup contextual. Portanto, a implementação final precisa expor uma seleção com `lineId`, `startOffset`, `endOffset`, `selectedText`, `hanzi` e, quando disponível, pinyin e tradução. Sem isso, Capturar e Marcar funcionarão apenas como demonstração visual.

## 7. Compatibilidade que deve ser preservada

A compatibilidade mais importante não é copiar cada classe antiga, mas preservar os **pontos de observação do código existente**. O JavaScript original provavelmente procura elementos por ID, alterna classes de estado e injeta HTML em regiões específicas. A versão renovada deve aceitar essa convivência durante uma fase de transição.

| Prioridade | Manter ou adaptar | Motivo |
|---|---|---|
| Alta | IDs de conteúdo, painel, abas, captura, seleção e quick-add | Podem ser dependências diretas do controller existente. |
| Alta | Estados `mastered`, `learning`, `unknown` | São a base do percentual e das listas lexicais. |
| Alta | Seleção em caracteres/ranges | É o núcleo de Capturar, Marcar e Cadastrar. |
| Alta | Payload do cadastro rápido | Deve continuar enviando hanzi, pinyin, significado e exemplo. |
| Média | Classes SCSS antigas | Podem ser substituídas visualmente, desde que os estados equivalentes existam. |
| Média | `stamp-sound` | Deve permanecer opcional e ser acionado apenas após sucesso real. |
| Média | Tradução bidirecional | Interessante, mas não comprovada como requisito do contrato original. |
| Baixa | Texto fixo de demonstração e números locais | Deve ser removido quando o back-end estiver conectado. |

## 8. Riscos atuais

O risco principal é conectar o back-end diretamente ao componente visual sem conhecer o contrato real. Isso poderia produzir uma interface bonita, porém quebrar ações como marcação, cadastro, áudio, busca e atualização de progresso. Outro risco é remover os overlays de seleção originais e assumir que clicar em uma frase é equivalente a selecionar uma palavra ou intervalo de caracteres.

Existe também um risco de semântica: o termo “progresso” aparece no produto, mas o significado correto, segundo a análise do usuário e do SCSS original, é progresso de conhecimento lexical. A interface deve evitar qualquer mensagem que sugira conclusão de parágrafos, tempo focado ou ritmo de leitura, a menos que esses dados existam comprovadamente no back-end.

Por fim, o percentual de `68%` usado na prévia é apenas uma demonstração. Na integração, ele deve ser derivado de dados reais. A fórmula precisa ser definida com o projeto, porque “palavras conhecidas” pode significar palavras únicas do texto, palavras cadastradas globalmente, tokens ponderados por frequência ou outra regra.

## 9. O que falta para a integração real

Para concluir a integração sem adivinhações, os arquivos necessários são `ReaderController.js`, `ReaderView.js`, `ReaderState.js`, `TextModel.js`, `ApiService.js`, `AppModel.js` e, se existirem, os módulos que definem o payload do back-end. Também será necessário conhecer exemplos reais de resposta para carregar um documento, consultar vocabulário, marcar uma palavra, cadastrar uma palavra, obter tradução e reproduzir áudio.

Com esses arquivos, o próximo trabalho deve ser feito em três passes: primeiro mapear o contrato exato; depois criar o adapter e preservar os IDs; por último substituir os dados locais da prévia pelos dados reais e validar cada evento do controller original.

## 10. Recomendação final

A versão renovada deve ser tratada agora como uma **camada visual candidata à integração**, não como substituta final do leitor original. A decisão correta é manter a direção visual atual, recuperar os contratos DOM do original, implementar a seleção por caracteres/ranges e conectar todas as ações a callbacks de domínio.

A tradução bidirecional pode permanecer no design como uma extensão discreta, mas não deve ser acoplada ao back-end antes de confirmar que o serviço existente suporta essa operação. O núcleo obrigatório é: renderizar o texto recebido, mostrar pinyin e traduções existentes, calcular o conhecimento lexical real, pesquisar palavras, marcar, desmarcar, cadastrar, ouvir e atualizar o estado sem perder compatibilidade com o controlador original.

## Referências locais analisadas

[1]: `reference/leitor.html` — shell original, IDs, overlays, abas e scripts referenciados.

[2]: `reference/base/base/_tokens.scss` — tokens globais, cores, tipografia e identidade visual.

[3]: `reference/reader/reader/_reader-progresso.scss` — barra segmentada de conhecimento, listas dominadas/desconhecidas e status documental.

[4]: `reference/reader/reader/_reader-captura.scss` — seleção de caracteres, âncora, range e popup contextual.

[5]: `reference/reader/reader/_reader-quick-add.scss` — regras e estados do cadastro rápido.

[6]: `reference/reader/reader/_reader-sel-sheet.scss` — bottom sheet de seleção mobile e popup desktop.

[7]: `reference/reader/reader/_reader-painel.scss` — painel lateral, traduções e linhas de texto.

[8]: `client/src/pages/Home.tsx` — versão renovada atual, ainda com dados locais de demonstração.
