# Diagnóstico — Tradução opcional no leitor

**Status:** proposta de implementação; nenhuma alteração funcional foi aplicada nesta etapa.

## Objetivo

Permitir uma leitura mais contínua, sem a tradução exibida logo abaixo de cada sentença, **sem remover traduções do texto, do painel contextual ou da base de dados**. A alteração deve permanecer independente dos modos de pinyin, do modo de captura, da seleção por intervalo, dos controles de teclado e dos scrolls já validados.

> A tradução deve continuar sendo um recurso de consulta. O que muda é apenas sua presença visual contínua no corpo do texto.

## Estado atual mapeado

| Área | Comportamento atual | Implicação para a proposta |
|---|---|---|
| Documento do leitor | Cada sentença renderiza uma tradução inline em `ReaderDocument`. | O componente pode deixar de renderizar somente esse parágrafo quando a preferência estiver desligada. |
| Painel contextual | A aba **Tradução** recebe a tradução da linha ativa de forma independente. | Continua como rota de consulta mesmo com a tradução inline oculta. |
| Preferências | Pinyin, tamanho de hanzi e tamanho de pinyin já são carregados e gravados por usuário. | A visibilidade da tradução cabe no mesmo contrato persistido. |
| Mobile | A aba de Tradução já está disponível dentro do painel móvel e a linha tocada se torna ativa. | O estudante mantém acesso deliberado à tradução após tocar a sentença e abrir o painel. |
| Interações do texto | Captura, seleção, foco de caracteres e pinyin operam sobre a linha de hanzi. | Ocultar o parágrafo de tradução não altera a árvore interativa dos caracteres. |

## Recomendação

Recomendo uma preferência persistida, booleana e conservadora chamada **`inlineTranslationVisible`**, inicialmente com valor **`true`**. Assim, quem já utiliza o leitor mantém a aparência atual após a atualização, enquanto quem preferir leitura fluida pode desativar a tradução abaixo das sentenças.

O controle deve entrar em **Ajustes**, junto com as demais escolhas de conforto de leitura, com o rótulo **“Tradução abaixo das sentenças”** e dois estados claros: **Mostrar** e **Ocultar**. O texto auxiliar deve explicar que a tradução continua acessível na aba **Tradução** do painel. Nesta primeira versão, não recomendo um segundo atalho na barra superior: ela já concentra pinyin, cobertura lexical e acesso ao painel, e adicionar mais um controle reduz espaço e aumenta o risco de colisão no mobile.

| Decisão | Proposta | Motivo |
|---|---|---|
| Escopo | Ocultar somente a tradução inline. | Preserva dados, painel contextual e alinhamento por sentença. |
| Padrão | Tradução inline visível. | Evita mudança inesperada para usuários existentes. |
| Persistência | Preferência por usuário no banco. | Mantém a escolha entre sessões, dispositivos e textos. |
| Consulta quando oculta | Aba **Tradução** do painel para a sentença ativa. | Mantém uma rota explícita, já existente e responsiva. |
| Renderização | Não renderizar o parágrafo inline quando desligado; não apenas torná-lo transparente. | Remove o ruído visual e não deixa espaço residual. |
| Pinyin e captura | Sem alterações. | As duas funções continuam operando somente sobre os tokens de hanzi. |

## Acessibilidade e comportamento responsivo

O controle usará um botão semântico com `aria-pressed`, nome acessível e estado visível. Quando a preferência estiver desligada, a mensagem de ajuda em **Ajustes** deixará claro que a consulta permanece na aba **Tradução**. A tradução não será escondida com opacidade, deslocamento visual ou uma camada sobre o texto; o parágrafo inline simplesmente não será renderizado. Isso elimina conteúdo visual redundante e evita áreas vazias entre as sentenças.

No desktop, o painel lateral de Tradução permanece aberto e atualiza ao passar o cursor, focar ou tocar uma sentença. No mobile, tocar a sentença continua definindo a linha ativa, e o painel móvel preserva a mesma tradução. O modo de captura continua priorizando a seleção de hanzi e não abre uma nova camada nem introduz gestos adicionais.

## Contrato técnico proposto

Se aprovado, a mudança será feita de forma incremental e compatível:

| Camada | Alteração planejada |
|---|---|
| `users` no schema | Adicionar `inlineTranslationVisible` como inteiro/booleano, `NOT NULL`, padrão `1`. |
| Migração | Gerar migração Drizzle, revisar o SQL e aplicá-lo antes de publicar o código dependente. |
| `LearningPreferences` | Incluir `inlineTranslationVisible: boolean`. |
| Leitura do leitor | Retornar a nova preferência; o cliente usa `true` se receber uma resposta legada sem o campo. |
| Mutação de preferências | Validar e persistir o novo booleano juntamente com pinyin e tamanhos. |
| `Reader.tsx` | Hidratar estado local, atualizar de forma imediata e enviar a preferência ao servidor. |
| `ReaderContextPanel` | Exibir o seletor em **Ajustes** e restaurar `true` no botão de padrões. |
| `ReaderDocument` | Receber a prop e renderizar a tradução inline apenas quando ela estiver ligada. |

## Regressões a cobrir antes da publicação

| Cenário | Resultado esperado |
|---|---|
| Preferência inicial e usuário existente | A tradução inline continua visível por padrão. |
| Ocultar e mostrar | O parágrafo desaparece e retorna sem alterar a ordem ou a linha ativa. |
| Painel contextual com tradução oculta | A sentença ativa continua exibindo a tradução no painel. |
| Captura e intervalo | Seleção por toque, teclado e intervalo permanecem funcionais. |
| Pinyin Sempre, Adaptativo e Sob demanda | A visibilidade do pinyin permanece independente da tradução. |
| Desktop e mobile | Painel, scroll e espaço disponível não sofrem regressão. |
| Persistência | A escolha reaparece após recarregar o leitor. |
| Falha ao salvar | A interface retorna ao estado anterior e mostra uma mensagem segura, sem expor dados técnicos. |

## Risco e mitigação

O risco técnico é baixo porque as traduções já existem como dados separados do painel contextual. A principal atenção é não acoplar o novo controle à barra de pinyin nem ao modo de captura, e aplicar a migração antes de depender do novo campo. Também será mantido o fallback para `true` durante a hidratação, reduzindo a chance de um breve estado sem traduções enquanto uma resposta antiga estiver em cache.

## Decisão solicitada

Se esta proposta estiver de acordo, a próxima etapa será implementar exatamente esta versão: **preferência persistida, padrão visível, controle em Ajustes e tradução sempre disponível no painel contextual**. Nenhuma mudança desta proposta altera a prática de revisão, as caixas SRS ou a telemetria P2, que continua deliberadamente adiada.
