# Relatório do funcionamento real do leitor

## Resumo executivo

O `js.zip` confirmou que o leitor original é uma aplicação JavaScript funcional, com autenticação, carregamento de textos e palavras via API, estado local, renderização dinâmica de `ruby`, seleção por caracteres, captura, marcação, cadastro rápido, áudio, pinyin, tradução e progresso lexical.

A versão renovada deve, portanto, ser integrada como uma nova camada de apresentação sobre esse fluxo existente. O JavaScript original não precisa ser otimizado ou reescrito neste momento. Ele precisa ser respeitado. O ponto central é preservar seus contratos: endpoints, formato de objetos, IDs do DOM, classes de estado, seleção por `ruby.ruby-char` e eventos esperados pelo `ReaderController`.

## 1. Arquivos encontrados

O pacote contém dezesseis arquivos JavaScript, organizados em helpers, serviços, modelos, controllers e views.

| Grupo | Arquivos | Responsabilidade observada |
|---|---|---|
| Bootstrap | `js/app.js` | Inicialização mínima da navegação geral. |
| Helper | `helpers/AppHelper.js` | DOM, toast, autenticação, TTS, pinyin, CJK, datas e SRS. |
| Serviço | `services/ApiService.js` | Comunicação com o back-end via `fetch`. |
| Modelos | `models/AppModel.js`, `TextModel.js`, `ReaderState.js` | Estado geral, modelo de texto e estado específico do leitor. |
| Controllers | `AppController.js`, `ReaderController.js` | Fluxos de dashboard, abertura do texto, captura, seleção e cadastro. |
| Reader views | `ReaderView.js`, `AvatarView.js` | Renderização do leitor e do avatar. |
| Outras views | `AppView.js`, `DashboardView.js`, `PendingView.js`, `ReviewView.js`, `TextView.js`, `WordsView.js` | Dashboard, revisão, pendências, textos e vocabulário. |

## 2. Contrato do back-end

O `ApiService` confirmou os endpoints utilizados pelo aplicativo. Todas as requisições usam `credentials: 'include'`, o que significa que a autenticação depende de sessão/cookies do projeto. Uma resposta `401` redireciona para `/login.html`.

| Método | Endpoint | Uso |
|---|---|---|
| `GET` | `/api/me` | Verificar usuário autenticado. |
| `GET` | `/api/words` | Carregar o vocabulário do usuário. |
| `GET` | `/api/texts` | Carregar textos disponíveis. |
| `GET` | `/api/pending` | Carregar palavras marcadas para estudo. |
| `GET` | `/api/stats` | Carregar estatísticas gerais. |
| `PUT` | `/api/{field}` | Sincronizar uma coleção completa. |
| `POST` | `/api/{field}` | Criar ou substituir um item individual. |
| `PATCH` | `/api/{field}/{id}` | Atualizar parte de um item sem alterar seu ID. |
| `DELETE` | `/api/{field}/{id}` | Remover um item individual. |
| `POST` | `/api/review` | Enviar uma revisão SRS. |
| `POST` | `/api/auth/logout` | Encerrar a sessão. |

O método `submitReview` documenta o payload de revisão como `{ wordId, box, nextReview, lastReviewedAt }` e espera estatísticas como `totalWordsReviewed`, `wordsReviewedToday`, `wordsReviewedThisWeek`, `streakCount` e `lastReviewDate`.

Isso esclarece uma distinção importante: o aplicativo possui estatísticas gerais de revisão e status do texto, mas o leitor não deve apresentar automaticamente isso como “ritmo de leitura”. O progresso lexical do texto é calculado pela `ReaderView` a partir das palavras e caracteres presentes naquele documento.

## 3. Inicialização real do leitor

O fluxo começa em `AppController.openTextReader(id)`. O controller localiza o texto carregado, atualiza `lastOpenedAt`, define `startedAt` se necessário, muda `readingStatus` para `in-progress` e envia um `PATCH` para `/api/texts/{id}`. Em seguida navega para:

```text
leitor.html?id={id}
```

No `ReaderController`, a inicialização acontece em quatro passos:

1. `AppHelper.authGuard()` verifica `/api/me` e redireciona se necessário.
2. O parâmetro `id` é lido da URL.
3. `/api/texts` é carregado e o texto correspondente é encontrado.
4. `/api/words` é carregado para marcar palavras conhecidas dentro do texto.

Depois disso, o controller chama `ReaderView.renderTextReader(t)`, aplica a preferência de pinyin armazenada em `localStorage` e registra todos os eventos do leitor.

## 4. Formato real dos textos

O `TextModel` básico declara `id`, `title`, `original` e `pinyin`, mas o leitor usa propriedades adicionais diretamente no objeto bruto. Portanto, o payload real de texto contém mais campos do que o modelo formal documenta.

| Campo observado | Uso |
|---|---|
| `id` | Identificação e atualização via API. |
| `title` | Título no topo do leitor. |
| `original` | Texto chinês original, dividido em sentenças. |
| `pinyin` | Pinyin do texto, usado na montagem das linhas. |
| `translation` | Tradução completa, dividida em sentenças no painel. |
| `tags` | Tags exibidas nos metadados. |
| `createdAt` | Data exibida nos metadados. |
| `readingStatus` | `not-started`, `in-progress` ou `completed`. |
| `startedAt` | Data de início do texto. |
| `lastOpenedAt` | Última abertura. |
| `completedAt` | Data de conclusão, quando aplicável. |

A tradução não é uma tradução bidirecional de consulta no sentido de alternar idioma de busca. O que o original possui de forma comprovada é uma **ligação bidirecional entre sentença chinesa e sentença traduzida**: passar o mouse sobre uma linha chinesa destaca a sentença correspondente em português, e passar o mouse sobre a sentença traduzida destaca a linha original.

Essa é a funcionalidade de “fator bidirecional” que deve ser preservada prioritariamente na nova interface.

## 5. Formato real das palavras

As palavras carregadas por `/api/words` são usadas tanto no leitor quanto na revisão SRS. O formato observado inclui:

| Campo | Uso |
|---|---|
| `id` | Identificação da palavra. |
| `hanzi` | Forma chinesa e chave de destaque no texto. |
| `pinyin` | Pronúncia exibida no painel e nas listas. |
| `meaning` | Significado em português. |
| `example` | Exemplo associado, especialmente no cadastro. |
| `tags` | Tags da palavra. |
| `box` | Caixa SRS; `box >= 4` é tratado como consolidado. |
| `nextReview` | Próxima revisão. |
| `lastReviewedAt` | Última revisão. |
| `createdAt` | Data de criação. |

O leitor considera uma palavra conhecida no texto quando algum caractere CJK de `word.hanzi` aparece em `text.original`. Para destacar o texto, ele ordena as palavras por comprimento decrescente e marca ocorrências antes de palavras menores. Essa ordem evita que uma palavra curta capture parte de uma palavra maior.

## 6. Como o progresso lexical é calculado

O progresso original não é calculado pelo número de parágrafos. A `ReaderView.renderProgressTab(t)` faz o seguinte:

1. Extrai todos os caracteres CJK do texto original.
2. Cria uma lista de caracteres únicos.
3. Constrói um mapa de caracteres para o maior `box` conhecido entre as palavras do usuário.
4. Classifica cada caractere como desconhecido, aprendendo ou consolidado.
5. Calcula percentuais separados para os três estados.

A regra principal é:

| Condição do caractere | Estado |
|---|---|
| Nenhuma palavra do usuário cobre o caractere | `unknown` / desconhecido |
| Existe cobertura, mas o maior `box` é menor que 4 | `learning` / aprendendo |
| Existe cobertura com `box >= 4` | `mastered` / consolidado |

Isso significa que a porcentagem exibida no produto deve ser conectada a esse cálculo real, não a um valor fixo e nem à quantidade de linhas lidas. Na versão renovada atual, o valor `68%` ainda é demonstrativo e deve ser substituído por uma função baseada em `text.original` e `state.words`.

O original também exibe listas de palavras conhecidas no texto e caracteres desconhecidos. A busca e os estados de vocabulário presentes na nova interface estão alinhados com essa lógica.

## 7. Seleção, captura e marcação

A captura é um fluxo baseado em `ruby`, não em clique simples de parágrafo. A `ReaderView` transforma cada caractere chinês em uma estrutura semelhante a:

```html
<ruby class="ruby-char" data-ch="安" data-line-idx="0" data-char-idx="0">
  <span class="vocab-hit" data-hanzi="安" data-line="0">安</span>
  <rt>ān</rt>
</ruby>
```

O `ReaderController` registra eventos no `#reader-body`. No mobile, usa `touchend`; no desktop, usa `click` em fase de captura. O usuário toca uma vez para criar uma âncora. Depois toca no mesmo caractere para confirmar uma palavra única ou em outro caractere para confirmar um intervalo.

Após a confirmação, o controller constrói um contexto:

```js
{
  hanzi,
  example,
  textId,
  textTitle
}
```

Esse contexto alimenta as ações seguintes:

| Ação | Comportamento real |
|---|---|
| Ouvir | `AppHelper.speakHanzi(ctx.hanzi)` usa `speechSynthesis` com voz `zh-CN`. |
| Copiar | Copia `ctx.hanzi` para o clipboard. |
| Marcar | Cria item pendente e sincroniza a coleção `/api/pending`. |
| Cadastrar | Abre o quick-add com hanzi, pinyin gerado e exemplo preenchido. |

No desktop, a seleção abre `.sel-anchor-popup` ancorado na linha. No mobile, abre `#sel-sheet` com overlay e ações grandes. Essa diferença deve ser preservada na integração porque ela resolve uma diferença real de interação entre mouse e toque.

## 8. Cadastro rápido

O fluxo do quick-add é funcional e precisa continuar compatível. O controller preenche:

- `#qa-hanzi` com o texto selecionado, somente leitura;
- `#qa-pinyin` com o pinyin gerado por `pinyin-pro`;
- `#qa-example` com a linha de exemplo;
- `#qa-meaning` vazio e focado.

Ao salvar, o significado é obrigatório e o objeto enviado para `POST /api/words` segue aproximadamente este formato:

```js
{
  id,
  hanzi,
  pinyin,
  meaning,
  example,
  tags: [],
  box: 1,
  nextReview,
  createdAt
}
```

Depois do sucesso, a aplicação atualiza o estado local, injeta os destaques da nova palavra sem renderizar todo o texto novamente e executa uma animação de confirmação. A nova interface deve manter esse comportamento cirúrgico para não perder posição de scroll nem seleção ativa.

## 9. Preferências e persistência local

O leitor armazena em `localStorage` a visibilidade do pinyin com a chave `reader-pref-pinyin`. Os tamanhos tipográficos são armazenados com chaves derivadas das variáveis CSS `--rfs-hz` e `--rfs-py`. As palavras e textos também podem ser persistidos localmente por `ReaderState`, embora a fonte principal seja a API.

A nova interface já possui controles equivalentes de pinyin e tamanho, mas precisa usar as mesmas chaves ou uma ponte de compatibilidade para que a preferência existente do usuário não seja perdida.

## 10. Comparação com a versão renovada

| Função original | Estado na versão renovada | Integração necessária |
|---|---|---|
| Carregar texto pelo `?id=` | Não implementado na prévia | Adicionar carregamento por adapter usando `id`. |
| Auth guard | Não implementado na prévia | Preservar a autenticação existente fora do componente visual. |
| Carregar `/api/texts` e `/api/words` | Não implementado | Substituir arrays locais por estado recebido. |
| Pinyin com persistência | Funciona apenas em estado local React | Conectar a `localStorage` original. |
| Destaque por palavra | Visualmente simulado por blocos | Renderizar tokens/ruby reais. |
| Captura por caractere/range | Ainda não implementada | Preservar `ruby.ruby-char`, âncora e seleção de intervalo. |
| Popup desktop de seleção | Não implementado exatamente | Reintroduzir `.sel-anchor-popup`. |
| Bottom sheet mobile de seleção | Não implementado exatamente | Reintroduzir `#sel-sheet` e seus IDs. |
| Marcar em `/api/pending` | Apenas feedback local | Conectar `loadPending` + `syncCollection`. |
| Cadastro em `/api/words` | Apenas feedback local | Enviar payload real e atualizar destaques. |
| Áudio TTS | Feedback local | Usar `AppHelper.speakHanzi` ou equivalente. |
| Tradução sentença a sentença | Ainda não implementada | Renderizar `.tr-sentence[data-idx]` e sincronizar hover. |
| Progresso lexical | Valor demonstrativo | Reproduzir o cálculo por caracteres e `box`. |
| Status do texto | Não deve virar “ritmo” | Manter somente se o produto quiser status documental separado. |
| Edição do texto | Botão visual | Conectar ao fluxo original quando houver editor. |

## 11. Recomendação de integração

A melhor estratégia não é reescrever o JavaScript. É criar uma implementação visual que respeite o JavaScript atual durante a transição.

A primeira camada a preservar é a entrada: `leitor.html?id={id}`. A segunda é o carregamento real via `/api/texts` e `/api/words`. A terceira é o DOM funcional: `#reader-body` deve continuar contendo `ruby.ruby-char` com `data-ch`, `data-line-idx` e `data-char-idx`. A quarta é o sistema de seleção, que deve continuar produzindo o contexto esperado pelo `ReaderController`. A quinta é a atualização do estado após ações remotas.

O React renovado pode substituir a renderização da `ReaderView`, mas deve manter uma ponte de compatibilidade. Essa ponte pode ser feita por callbacks e atributos `data-*`, ou por um wrapper que exponha os mesmos IDs e dispare as mesmas operações do controller. O importante é não transformar “Marcar”, “Cadastrar”, “Ouvir” e “Copiar” em ações puramente locais.

## 12. Conclusão

Agora está confirmado que o leitor original tem uma base JavaScript sólida e que boa parte do comportamento que parecia ausente no HTML vem dos dados da API e da renderização dinâmica da `ReaderView`.

A interface renovada pode ser integrada, mas a próxima implementação deve deixar de usar conteúdo demonstrativo. O objetivo deve ser substituir progressivamente a `ReaderView` visual, mantendo o `ApiService`, o `ReaderState`, o `ReaderController` e os contratos de seleção. A funcionalidade bidirecional comprovada é o destaque sincronizado entre texto chinês e tradução, não necessariamente uma troca de idioma de busca.

## Referências locais

[1]: `reference/js/js/services/ApiService.js` — endpoints, métodos HTTP, autenticação e payload de revisão.

[2]: `reference/js/js/controllers/ReaderController.js` — inicialização, eventos, captura, seleção, ações e quick-add.

[3]: `reference/js/js/views/ReaderView.js` — renderização de texto, ruby, vocabulário, tradução e progresso lexical.

[4]: `reference/js/js/models/ReaderState.js` — estado do leitor e persistência local.

[5]: `reference/js/js/models/TextModel.js` — campos básicos do modelo textual.

[6]: `reference/js/js/helpers/AppHelper.js` — pinyin, TTS, CJK, clipboard, SRS e utilitários DOM.

[7]: `reference/js/js/controllers/AppController.js` — abertura do leitor, atualização do status documental e navegação por `id`.

[8]: `client/src/pages/Home.tsx` — prévia renovada atual, ainda com dados locais demonstrativos.
