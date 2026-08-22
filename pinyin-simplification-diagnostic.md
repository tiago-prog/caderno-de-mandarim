# Diagnóstico — Simplificação dos modos de pinyin

**Status:** análise concluída; nenhuma mudança funcional foi aplicada nesta etapa.

## Decisão recomendada

Recomendo remover o modo **Sob demanda** e substituí-lo pelo modo persistente **Desligado**. O conjunto final fica mais claro, com três escolhas exclusivas: **Sempre**, **Adaptativo** e **Desligado**.

| Modo | Comportamento proposto | Finalidade de estudo |
|---|---|---|
| **Sempre** | Pinyin em todos os caracteres. | Leitura inicial, reconhecimento e consulta contínua. |
| **Adaptativo** | Pinyin apenas em caracteres novos ou ainda em aprendizagem. | Redução gradual de apoio visual conforme o domínio. |
| **Desligado** | Pinyin oculto por toda a leitura. | Leitura focada em hanzi sem qualquer gesto adicional. |

Essa composição preserva as duas abordagens que já funcionaram bem — apoio integral e apoio adaptativo — e transforma a terceira em uma escolha direta. Não haverá pressão contínua, hover obrigatório, captura de ponteiro nem bloqueio de seleção nativa associado ao botão de pinyin.

> O modo **Desligado** é a versão simples e previsível do objetivo que o antigo Sob demanda tentava atender: estudar sem pinyin, mas sem exigir que o estudante mantenha um botão pressionado.

## Estado atual e impacto

| Área | Estado atual | Ajuste necessário após aprovação |
|---|---|---|
| Preferência persistida | Aceita `always`, `adaptive` e `on-demand`. | Aceitar `always`, `adaptive` e `off`. |
| Dados existentes | Alguns usuários podem já ter `on-demand` salvo. | Migração de dados única: converter `on-demand` em `off`. |
| Botão da barra | Alterna para Sob demanda e, nesse estado, exige segurar para revelar. | Passa a alternar diretamente entre **Sempre** e **Desligado**, sem gesto de pressão. |
| Ajustes | Exibe Sob demanda e instruções de hover/foco/pressão. | Exibe **Desligado** e uma explicação breve, sem instruções gestuais. |
| Documento | Recebe `revealPinyin` para a revelação temporária. | Remove essa prop e mantém a regra de visibilidade puramente pelo modo escolhido. |
| Segurança de toque | Há código específico para prevenir seleção/cópia enquanto o botão é pressionado. | Pode ser removido, pois não existirá mais pressionamento prolongado. |
| Testes | Cobrem pressão, cancelamento e revelação temporária. | Serão substituídos por testes de ocultação persistente e migração de preferência. |

## Interação proposta

No painel **Ajustes**, os três botões serão apresentados como **Sempre**, **Adaptativo** e **Desligado**. O texto auxiliar será simples: **“O pinyin permanece oculto durante toda a leitura.”**

Na barra do leitor, o botão continuará compacto, ao lado de **Tradução**, mas deixa de ter a função de segurar. Um toque alterna de maneira determinística entre **Pinyin sempre** e **Pinyin desligado**. O modo Adaptativo permanece uma escolha pedagógica explícita do painel; isso evita que um toque rápido mude acidentalmente uma configuração mais específica.

| Controle | Sempre | Adaptativo | Desligado |
|---|---|---|---|
| Ajustes | Seleciona Sempre. | Seleciona Adaptativo. | Seleciona Desligado. |
| Botão rápido da barra | Um toque seleciona Desligado. | Um toque seleciona Desligado. | Um toque seleciona Sempre. |
| Pressionar e segurar | Sem ação especial. | Sem ação especial. | Sem ação especial. |

## Compatibilidade e riscos

A mudança exige apenas uma **migração de valor**, não uma nova coluna: `on-demand` será convertido para `off` no banco antes de o cliente depender do novo valor. Enquanto houver cache de sessão ou resposta antiga, o cliente tratará qualquer valor legado `on-demand` como `off`, impedindo uma tela sem pinyin em estado inconsistente.

Pinyin adaptativo continuará usando exatamente a regra aprovada: caracteres novos e palavras em aprendizagem mantêm suporte; caracteres consolidados o ocultam. Captura, seleção de intervalo, teclado, tradução opcional, leitura concluída, painel móvel e estatísticas de revisão não dependem da revelação temporária e não devem mudar.

## Validação planejada

Após aprovação, a implementação será acompanhada por testes para: conversão do valor legado; visibilidade em Sempre, Adaptativo e Desligado; ausência de gesto de pressão; mudança pelo painel e pela barra; persistência após recarregar; seleção/captura normal no mobile; e preservação de tradução opcional. Em seguida serão executados `pnpm check`, `pnpm test`, `pnpm build` e uma publicação para sua validação em desktop e mobile.

## Aprovação solicitada

Se estiver de acordo, implementarei esta proposta com a nomenclatura exata **Sempre / Adaptativo / Desligado**, convertendo automaticamente qualquer preferência antiga **Sob demanda** para **Desligado**.
