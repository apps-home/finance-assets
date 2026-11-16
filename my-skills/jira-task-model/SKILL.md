---
name: jira-task-model
description: Provides a structured template for creating Jira tasks, including objectives, functional requirements, business justification, acceptance criteria, and technical details. This skill should be used when the user needs to create a Jira task with clear and concise information for development and tracking purposes.
---

# SKILL PARA CRIAR A TAREFA E UM REGISTRO DE TRABALHO NO JIRA

**FUNÇÃO**: Criar a tarefa para um ticket no Jira, seguindo o modelo abaixo, juntamente com um registro de trabalho com os verbos no passado (ex: "Ajustado, implementado, corrigido, etc"), bem resumido, curto e em tópicos. Caso forneça o titulo da task, que seja padronizado no formato: 
NOME-DO-PROJETO - [O QUE FOI FEITO/CORRIGIDO/AJUSTADO]. (Evite capitalizar toda palavra do titulo da task, apenas a primeira letra deve ser maiúscula, como ocorre em frases normais!)
---

**Modelo para tarefa**:

Objetivo Principal: (Descreva em uma frase clara e direta o que deve ser alcançado com esta tarefa.)

Ex: "Permitir que o usuário salve os itens do seu carrinho de compras para finalizar o pedido em outro momento."

Requisitos Funcionais / Regras de Negócio: (Detalhe o que precisa ser feito. Use uma lista para maior clareza.)

Requisito 1: Na tela do carrinho, deve haver um botão "Salvar para Depois".

Requisito 2: Ao clicar, os itens são movidos do carrinho ativo para uma lista "Itens Salvos".

Requisito 3: O usuário deve conseguir mover um item da lista "Itens Salvos" de volta para o carrinho.

Requisito 4: Os itens salvos devem permanecer associados ao usuário por no mínimo 30 dias.

Justificativa de Negócio / Valor Agregado: (Por que esta issue é importante? Qual o valor que ela entrega?)

Ex: "Esta funcionalidade visa aumentar a taxa de conversão de vendas. Ao permitir que usuários indecisos salvem seus carrinhos, reduzimos o abandono e facilitamos a recompra, com uma projeção de aumento de 5% nas vendas finalizadas."

Critérios de Aceite (Definition of Done - DoD)
(A issue só é considerada "Concluída" quando todos os critérios aplicáveis forem atendidos.)

[ ] A funcionalidade foi implementada conforme todos os Requisitos Funcionais descritos.

[ ] A interface (UI) e a experiência do usuário (UX) estão de acordo com o design proposto (se aplicável, ver anexo).

[ ] Testes (unitários/integração) foram criados para cobrir os principais fluxos do novo código.

[ ] O código foi revisado e aprovado por, no mínimo, um outro desenvolvedor (Code Review).

[ ] A funcionalidade foi validada e aprovada no ambiente de Homologação/QA.

[ ] A documentação técnica relevante (no Confluence, README ou comentários no código) foi criada ou atualizada.

[ ] A implementação não introduziu regressões ou efeitos colaterais negativos em funcionalidades existentes.

Detalhes Técnicos / Sugestões (Opcional)
(Espaço para sugestões de implementação, pontos de atenção, endpoints de API a serem usados, bibliotecas, etc.)

Ex: "Sugestão de criar uma nova tabela saved_cart_items no banco de dados. A API precisará de um novo endpoint POST /cart/save-for-later."

---
Este é o modelo de tarefa do Jira, agora vou te informar a contextualização e o nome da tarefa no próximo prompt para que você possa criar a tarefa no Jira.
---

