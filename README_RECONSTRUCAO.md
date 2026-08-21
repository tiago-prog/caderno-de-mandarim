# Caderno de Mandarim — reconstrução React

Esta versão substitui o frontend estático por uma aplicação React com tRPC, banco de dados relacional e autenticação integrada. A interface preserva a organização funcional do projeto legado: **Início**, **Palavras**, **Textos**, **Revisão** e **Leitor**.

## Fluxos implementados

| Área | Comportamento implementado |
|---|---|
| Autenticação | Sessão protegida por OAuth; cada registro de aprendizagem é isolado por usuário. |
| Vocabulário | Criar, editar, excluir, buscar e organizar palavras por tags, notas, significado, pinyin e caixa SRS. |
| Capturas | Palavras marcadas durante a leitura entram em pendências e podem ser abertas no cadastro completo. |
| Textos | Criar, editar, excluir e abrir textos com original, tradução, pinyin e tags. |
| Leitor | Ruby com **pinyin acima de cada hanzi**, cálculo de cobertura lexical, seleção por intervalo, áudio do navegador, cópia, marcação, cadastro e painel com rolagem independente. |
| Revisão | Sessão de até 20 itens vencidos, intervalos legados para esquecida/difícil/fácil e repetição única de palavras esquecidas na mesma sessão. |

## Dados e banco

As tabelas `users`, `words`, `texts`, `pendingCaptures` e `reviews` foram criadas no banco do projeto. As tags são armazenadas como JSON serializado em texto por compatibilidade com o banco provisionado. O bootstrap adiciona três textos iniciais **apenas uma vez** por usuário novo; apagar a biblioteca não faz com que os textos retornem.

Os arquivos do projeto anterior permanecem em `rebuild-input/` exclusivamente como referência. A aplicação nova não executa o back-end Go legado. Para migrar dados reais do SQLite do sistema anterior, use uma rotina única e validada que converta palavras, textos, pendências e as estatísticas de cada conta para o novo schema; nunca substitua diretamente os registros em produção.

## Verificação

O projeto deve ser validado com os comandos abaixo.

```bash
pnpm check
pnpm test
pnpm build
```

O pacote inclui testes unitários para as regras de repetição espaçada, incluindo mapeamento de caixas, limites de intervalo e comportamento de cada avaliação.
