# Entrega final do leitor

## Conteúdo

A entrega está dividida em três artefatos. `leitor.html` é a página HTML integrável, preparada para receber o `id` pela URL e inicializar o `ReaderController`. `leitor-integravel.scss.zip` contém os SCSS originais, `_reader.scss`, `_delivery-overrides.scss` e os CSS compilados para uso imediato. `leitor-preview-react.zip` contém a prévia React renovada, destinada à referência visual e à evolução posterior.

## Integração do HTML

O HTML deve ser colocado ao lado do JavaScript original, preservando a estrutura de caminhos abaixo:

```text
leitor.html
styles/_reset.scss
styles/_app.scss
styles/_reader.scss
styles/reader.css
js/helpers/AppHelper.js
js/services/ApiService.js
js/models/ReaderState.js
js/models/TextModel.js
js/views/ReaderView.js
js/controllers/ReaderController.js
assets/leitor-paper-texture.png
assets/leitor-mark.png
```

A página mantém os contratos principais usados pelo JavaScript original: `#reader-body`, `#reader-title`, `#reader-meta`, `#reader-edit-btn`, `#reader-capture-btn`, `#rp-capture-bar-text`, `#reader-panel`, `#reader-panel-overlay`, `#rp-panel-tab`, `#rp-tab-translation`, `#rp-tab-progress`, `#rp-tab-settings`, `#rp-vocab-bar`, `#rp-reading-status-bar`, `#reader-pinyin-toggle`, `#sel-sheet`, `#sel-sheet-hanzi`, `#sel-sheet-speak`, `#sel-sheet-copy`, `#sel-sheet-mark`, `#sel-sheet-register`, `#quick-add-overlay`, `#qa-hanzi`, `#qa-pinyin`, `#qa-meaning`, `#qa-example`, `#qa-save`, `#qa-cancel` e `#toast`.

A inicialização continua sendo feita por `new ReaderController()`. O fluxo esperado permanece `leitor.html?id={id}`, com carregamento do texto e das palavras por meio do JavaScript original. O HTML não inclui dados fictícios do back-end.

## Observação sobre o CSS

`styles/reader.css` é uma versão pronta para navegador da camada de entrega. `styles/delivery-overrides.css` deve ser carregado depois dele para aplicar a fidelidade final. `_reader.scss` e `_delivery-overrides.scss` são as fontes editáveis correspondentes. `_reset.scss` e `_app.scss` são os arquivos originais enviados, preservados para que a integração possa escolher entre a composição atual e a camada nova.

A camada nova usa os mesmos identificadores e classes dinâmicas esperados pelo `ReaderController` e pela `ReaderView`, incluindo `ruby.ruby-char`, `data-ch`, `data-line-idx`, `data-char-idx`, `.reader-line`, `.vocab-hit` e `.tr-sentence`. O pacote passou a incluir os módulos JavaScript analisados dentro de `js/`; o `ReaderView` foi ajustado somente na composição visual, mantendo os endpoints e o fluxo de dados existentes.

## Fontes e dependências externas

Para reproduzir a identidade visual da prévia, a página carrega `DM Sans`, `DM Serif Display`, `JetBrains Mono` e `Noto Serif SC` pelo Google Fonts. O pinyin gerado no cadastro rápido depende de `pinyin-pro`, carregado pelo CDN `unpkg`. Os ativos de textura e marca estão incluídos localmente em `assets/`.

Em um ambiente sem acesso externo à internet, hospede localmente as quatro famílias tipográficas e o arquivo do `pinyin-pro`, alterando as referências no `<head>` antes da publicação.

## Prévia React

A pasta `leitor-preview-react` representa o protótipo visual mais recente. Ela demonstra pinyin por caractere, progresso lexical calculado por `box`, captura, seleção de intervalo, busca, tradução de apoio, painel responsivo e scroll independente. Essa prévia ainda não substitui o `ApiService` real; para produção, o HTML integrável deve ser conectado ao JavaScript e ao back-end originais.

## Validação

A versão React foi validada com `pnpm check` e `pnpm build`. O layout foi verificado em desktop e mobile. A entrega não altera `server/`, endpoints ou banco de dados.
