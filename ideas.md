# Direção visual — Leitor Renovado

## Abordagens consideradas

### Abordagem 1 — Margem Editorial
Interface inspirada em livros de estudo e cadernos de notas: papel quente, tinta escura, acentos de carimbo e uma composição assimétrica que prioriza leitura contínua.

**Probability:** 0.07

### Abordagem 2 — Arquivo Noturno
Leitor escuro e silencioso, com camadas de cinza-azulado, foco em concentração e controles compactos para sessões longas.

**Probability:** 0.04

### Abordagem 3 — Oficina Modular
Sistema claro, funcional e modular, com cartões utilitários, métricas expostas e linguagem visual de ferramenta de produtividade.

**Probability:** 0.09

## Abordagem escolhida — Margem Editorial

### Design Movement
Editorial modernism com referências de livros anotados, sinalização de biblioteca e interfaces de escrita assistida.

### Core Principles
1. **Leitura em primeiro plano:** o texto ocupa o centro da experiência; painéis e controles são contextuais e nunca competem com o conteúdo.
2. **Hierarquia por contraste:** tinta, papel, linha e carimbo organizam a informação sem depender de excesso de bordas ou sombras.
3. **Responsividade estrutural:** no desktop, o painel apoia a leitura; no mobile, ele vira um bottom sheet claro e alcançável.
4. **Estado sempre visível:** progresso, pinyin e captura devem comunicar seu estado com microcopy objetiva e feedback imediato.

### Color Philosophy
A base em marfim cria a sensação de página impressa e reduz a fadiga visual. O azul-tinta dá profundidade e legibilidade para textos e navegação. O coral queimado é o **selo de ação**: aparece em decisões, captura e elementos que pedem atenção. O verde jade fica reservado para confirmação, vocabulário dominado e estados positivos.

### Layout Paradigm
Uma composição de duas margens: a coluna de leitura cresce fluidamente, enquanto o painel lateral funciona como anotação na margem direita. Em telas pequenas, a margem lateral deixa de ocupar espaço e se transforma em uma lâmina inferior com ações grandes e seguras para toque.

### Signature Elements
- Linha de progresso como um marcador de livro fino, com pequenos pontos de vocabulário.
- Blocos de informação com filete vertical coral, remetendo a anotações de margem.
- Textura de papel extremamente discreta em superfícies de leitura, sem prejudicar o contraste.

### Interaction Philosophy
Interações devem parecer físicas e editoriais: botões confirmam com um pequeno deslocamento, abas trocam conteúdo sem teatralidade e ações de seleção apresentam uma folha de opções no mobile. Cada mudança deve ter um estado claro, sem depender apenas de cor.

### Animation
Usar transições rápidas de 160–240ms com easing de saída forte. A entrada do painel usa deslocamento curto e opacidade; o bottom sheet parte de 95% de escala e leve deslocamento, nunca de escala zero. O texto não deve piscar nem animar em ações frequentes. Respeitar `prefers-reduced-motion` e remover movimentos não essenciais.

### Typography System
- **Display e títulos:** `DM Serif Display`, com peso regular e uso pontual para títulos de leitura.
- **Interface e corpo:** `DM Sans`, pesos 400, 500, 600 e 700.
- **Dados e pinyin:** `JetBrains Mono`, em tamanhos pequenos e com espaçamento controlado.
- Hanzi usa `Noto Serif SC` como fallback principal para preservar desenho de caracteres e ritmo vertical.

### Brand Essence
Um espaço de leitura assistida para quem estuda idiomas por contexto, com foco em concentração, captura rápida e revisão sem ruído.

**Personalidade:** atento, culto, direto.

### Brand Voice
Headlines são calmas e específicas. CTAs usam verbos curtos e concretos. Microcopy explica o estado sem soar técnica ou genérica.

> “Leia no seu ritmo. Marque o que merece voltar.”
>
> “A margem está pronta para a próxima palavra.”

### Wordmark & Logo
O símbolo é um livro aberto reduzido a duas formas geométricas, atravessado por uma faixa vertical que lembra luz entrando entre páginas. O wordmark deve ser tipográfico em `DM Serif Display`, com espaçamento compacto e sem transformar o nome em um bloco pesado.

### Signature Brand Color
**Coral de carimbo — `#C8644A`**. É a cor proprietária da ação: quente o bastante para orientar e sóbria o bastante para continuar editorial.

## Style Decisions

- Os controles utilitários devem usar linguagem de artefatos editoriais: etiquetas de biblioteca, abas carimbadas, marcadores e notas de margem.
- A linha de progresso é o motivo de navegação proprietário: deve se comportar como um marcador fino com estados e pontos de vocabulário integrados.
- O coral `#C8644A` é reservado para ação editorial decisiva e seleção ativa; a estrutura comum fica em tinta e papel.
