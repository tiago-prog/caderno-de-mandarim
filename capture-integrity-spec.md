# Integridade de captura e cadastro

## Problemas mapeados

O banco já impede duas palavras idênticas por usuário, mas o roteador delegava essa validação apenas ao índice e a interface aguardava a resposta remota para fechar a seleção. As pendências não possuíam índice de unicidade nem verificação no servidor. Assim, toques repetidos podiam criar pendências duplicadas e toda marcação aparentava atraso até o retorno da rede.

## Regra canônica

A chave lexical é o valor de `hanzi` já normalizado pelo schema de entrada (`trim`) dentro do mesmo usuário. Uma palavra presente no caderno impede nova palavra e nova pendência com a mesma chave. Uma pendência presente impede outra pendência com a mesma chave. Quando uma palavra é criada, qualquer pendência da mesma chave é removida, pois deixa de representar trabalho pendente.

| Operação | Palavra existente | Pendência existente | Resultado |
|---|---:|---:|---|
| Criar pendência | Sim | Qualquer | Não cria; informa que a palavra já está no caderno. |
| Criar pendência | Não | Sim | Não cria; informa que a captura já está pendente. |
| Criar pendência | Não | Não | Cria uma pendência única. |
| Criar palavra | Sim | Qualquer | Não duplica; remove pendência correspondente, se houver. |
| Criar palavra | Não | Sim ou não | Cria a palavra e remove as pendências correspondentes. |

## Resposta imediata no leitor

Ao pressionar **Marcar**, a selection sheet fecha e uma pendência temporária entra no cache local antes da rede responder. O usuário recebe confirmação instantânea. Se a requisição falhar, a entrada temporária é removida, a seleção é restaurada e uma mensagem de erro explica que a captura não foi gravada. Se o servidor identificar uma repetição que chegou por concorrência, a entrada temporária é descartada e a mensagem informa o estado já existente.

## Garantias de persistência

O índice único existente de `words(userId, hanzi)` continua protegendo o caderno. A implementação acrescentará o índice único de `pendingCaptures(userId, hanzi)` e verificações explícitas no roteador, de modo que o cliente receba um resultado semântico em vez de depender de erro de banco.

## Implementação concluída

A migração `0004_omniscient_jamie_braddock.sql` criou a restrição única de pendências no banco. Antes da migração, foi verificado que não havia pendências repetidas entre si; uma pendência legada que já correspondia a uma palavra cadastrada foi removida pela regra de saneamento. O roteador agora retorna estados explícitos para criação (`created`, `existing`, `word-exists` e `pending-exists`) e limpa pendências correspondentes durante o cadastro de uma palavra.
