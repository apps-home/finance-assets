# Regras de Negócio — <nome do app>

> Fonte da verdade do comportamento do app. Cada regra tem um ID estável (`RN-xxx`) que aparece no nome de pelo menos um teste. Regras adiadas levam `[ADIADA]` na linha. Nunca reutilize um ID.

## Glossário
- **<termo>**: definição curta.

## Regras

| ID | Regra (entrada → condição → resultado) | Tipo | Erro esperado (`code`) |
|---|---|---|---|
| RN-001 | <ex.: Nome do item é obrigatório, 1 a 80 caracteres, sem espaços só> | validação | `ITEM_NAME_INVALID` |
| RN-002 | <ex.: Não podem existir dois itens com o mesmo nome na mesma categoria (sem diferenciar maiúsculas)> | invariante | `ITEM_DUPLICATED` |
| RN-003 | <ex.: Após 5 tentativas erradas, bloquear por 30s; dobrar a cada novo bloqueio> | limite/tempo | `TOO_MANY_ATTEMPTS` |

Tipos: validação · invariante · estado/transição · limite/tempo · permissão · efeito colateral.

## Casos por regra (Dado / Quando / Então)

### RN-001
- Dado um nome vazio, quando criar o item, então falha com `ITEM_NAME_INVALID`.
- Dado um nome com 80 caracteres, quando criar o item, então cria. Com 81, falha. (borda)

### RN-002
- ...

## Fora de escopo (por enquanto)
- ...

## Decisões em aberto
- ...
