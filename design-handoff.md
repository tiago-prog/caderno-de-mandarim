# Handoff visual — 生词本 / Leitor Renovado

## Objetivo

Este pacote reúne os arquivos visuais e as estruturas de interface atuais para uma nova IA trabalhar no redesign do aplicativo. A orientação é **alterar a apresentação sem quebrar o funcionamento**: autenticação, tRPC, captura, seleção, pinyin, tradução, revisão SRS, perfil social e compartilhamento devem continuar operando com os mesmos contratos.

## Direção visual atual

O produto usa a direção **Margem Editorial**: papel marfim, tinta azul-petróleo, coral queimado e jade, com tipografia editorial e controles compactos. A identidade combina sensação de caderno de estudo com leitura chinesa contemporânea. O redesign pode mudar a composição, mas deve conservar contraste, hierarquia, foco visível e legibilidade em telas estreitas.

| Elemento | Referência atual | Cuidados para o redesign |
|---|---|---|
| Fundo | Marfim e superfícies claras | Não reduzir contraste entre conteúdo, painel e overlays. |
| Texto principal | Azul-petróleo escuro | Preservar legibilidade em hanzi, pinyin e português. |
| Ação principal | Coral | Manter estados hover, foco, pressionado e desabilitado. |
| Estado positivo | Jade | Não depender apenas da cor; usar rótulo ou ícone. |
| Tipografia | DM Serif Display, Noto Serif SC e JetBrains Mono | Testar fallback para caracteres chineses e números. |
| Responsividade | Desktop, tablet e mobile | Não reintroduzir scroll concorrente em drawers, sheets ou diálogos. |

## Arquivos CSS

| Arquivo | Responsabilidade |
|---|---|
| `client/src/index.css` | Tokens globais, reset, tipografia, tema e utilitários gerais. |
| `client/src/final-tune.css` | Ajustes finais transversais do produto. |
| `client/src/scroll-foundation.css` | Fundação de scroll, contenção e comportamento responsivo das superfícies. |
| `client/src/reader-next.css` | Estrutura visual principal do leitor. |
| `client/src/components/reader/readerFullTranslation.css` | Bloco de tradução integral no leitor. |
| `client/src/components/reader/readerPinyinModes.css` | Estados e apresentação dos modos Sempre, Adaptativo e Desligado. |
| `client/src/components/reader/readerPinyinReveal.css` | Regras legadas relacionadas à revelação de pinyin; revisar antes de remover, pois o comportamento atual não usa mais Sob demanda. |
| `client/src/components/reader/readerTranslationControls.css` | Controle de tradução inline e atalho junto do pinyin. |
| `client/src/profile.css` | Perfil próprio, estatísticas, privacidade e linha de selos cumulativos. |
| `client/src/social.css` | Pessoas, pesquisa, perfis públicos, conexões, compartilhamento e leitura recebida. |

## Estruturas de interface

Os componentes abaixo são a referência para preservar comportamento enquanto o visual for redesenhado.

| Estrutura | Arquivos principais | O que não quebrar |
|---|---|---|
| Shell e navegação | `LearningShell.tsx`, `App.tsx` | Rotas, navegação Pessoas, perfil e estado de autenticação. |
| Conta e avatar | `AccountPanel.tsx` | Abertura pelo avatar, drawer, logout e confirmação segura. |
| Leitor | `Reader.tsx`, `ReaderDocument.tsx`, `ReaderContextPanel.tsx`, `ReaderViewportLayers.tsx` | Linha ativa, captura, seleção por intervalo, pinyin, tradução e overlays. |
| Textos | `Texts.tsx` | Cadastro integral, detalhamento opcional, edição, exclusão, leitor e compartilhamento. |
| Perfil | `Profile.tsx` | Estatísticas reais, privacidade e selos cumulativos. |
| Social | `Social.tsx` | Pesquisa, conexões, aceite, bloqueio, compartilhamento, aceite do destinatário e revogação. |
| Dashboard | `Home.tsx` | Cards, progresso, revisão e retomada de leitura. |
| Revisão | `Review.tsx` | Prática livre, agenda normal e prática extra com progressão SRS. |

## Sistema de selos

Os selos representam conquistas cumulativas de sequência real. O redesign deve mostrar **todos os selos conquistados em ordem**, não substituir o selo anterior. O selo atual pode receber destaque e o próximo marco pode aparecer como objetivo. Uma quebra da sequência atual não remove conquistas históricas. A visibilidade dos selos segue a preferência de privacidade do perfil.

## Regras de interação que devem ser preservadas

A tradução integral pode ser automaticamente segmentada quando a correspondência for segura; quando não for, permanece como fallback integral. A preferência de tradução inline pode ocultar a apresentação abaixo das sentenças sem remover a tradução do painel. O pinyin usa somente **Sempre**, **Adaptativo** e **Desligado**; não reintroduzir o gesto Sob demanda.

No mobile, o leitor precisa continuar com superfícies independentes e roláveis. Painéis, drawers, diálogos e formulários devem manter lock do fundo, área interna rolável, safe areas e foco acessível. Captura e seleção devem permanecer acima do conteúdo sem deslocar ações para o final da página.

## Escopo recomendado para a IA de design

A IA de design pode redesenhar tokens, espaçamentos, bordas, sombras, composição de cards, ícones, tipografia e transições. Deve evitar alterações em `server/`, `drizzle/`, contratos tRPC, nomes de campos, rotas, handlers de eventos e regras de autorização. Se precisar reorganizar JSX, preserve os atributos semânticos, os callbacks e as regiões de portal.

Antes de entregar qualquer redesign, validar desktop e mobile, especialmente: abertura do painel do leitor; captura de palavra; seleção de intervalo; tradução visível e oculta; três modos de pinyin; formulário de texto com teclado virtual; perfil pelo avatar; pesquisa de pessoas; aceite e revogação de compartilhamento; e leitura de texto recebido.

## Conteúdo do pacote

O diretório inclui os CSS atuais, os componentes e páginas de referência, testes de interação relacionados e este guia. Arquivos de ambiente, dependências instaladas, builds temporários, logs e credenciais não fazem parte do pacote.
