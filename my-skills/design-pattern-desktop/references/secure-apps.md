# Apps que guardam segredos / dados sensíveis

Use quando houver senhas, tokens, chaves, cartões, dados pessoais ou financeiros. Padrão extraído do Vault.

## Princípios
1. **Toda criptografia e todo acesso a segredo ficam no Rust.** O frontend nunca recebe chave nem dados descriptografados em massa. Listagens devolvem só metadados + máscara (`••••1234`). O valor real só sai por command explícito (`reveal_*`) e é descartado no frontend após timeout; copiar = command `copy_*` que escreve no clipboard sem passar pelo JS.
2. **Senha mestra**: KDF Argon2id (`argon2`), salt aleatório por cofre (≥16 B), parâmetros guardados junto ao cofre (m≥19 MiB, t≥2, p=1 como piso). Nunca persistir senha nem chave derivada.
3. **AEAD**: XChaCha20-Poly1305 (`chacha20poly1305`) com nonce aleatório de 24 B por registro; AAD = id do registro (impede trocar blobs entre registros). Adulteração → erro (teste obrigatório).
4. **Chave de sessão** em tipo `DerivedKey` com `Zeroize + ZeroizeOnDrop`; segredos em trânsito em `secrecy::SecretString`/`SecretVec`. Bloquear = `*session = None` (drop zera).
5. **Verificador de senha**: criptografar um valor conhecido com a chave derivada e tentar abrir; comparar com `subtle::ConstantTimeEq` onde houver comparação manual.
6. **Anti brute-force**: contador de falhas em memória + atraso progressivo (1,2,4,8… s, teto 60 s) aplicado antes de responder; resetar no sucesso.
7. **Troca de senha**: re-criptografar todos os registros numa transação (`batch_update`); se falhar, nada muda.
8. **Backup**: arquivo `.<app>` = cabeçalho versionado + salt/params + payload AEAD, protegido por senha (pode ser a mestra). Importação valida versão/tamanho e nunca sobrescreve sem confirmação. CSV importado → avisar para apagar o arquivo.
9. **Logs/erros**: nunca valores sensíveis, nem em `Debug` (implemente `Debug` manual que redige campos secretos). Erros genéricos ao frontend.
10. `contentProtected: true` na janela; CSP restritiva; sem rede.

## Esquema de tabelas típico
`vault(id, kdf_salt BLOB, kdf_params TEXT, verifier BLOB, created_at)`; `items(id, vault_id FK, kind, title, platform, tags TEXT(json), favorite, masked_preview, payload BLOB, nonce BLOB, created_at, updated_at)`; `settings(id, ...)`; metadados pesquisáveis ficam em claro (título/tags) — **decida e comunique** o que fica em claro; se título também for sensível, criptografe e busque em memória.

## Testes obrigatórios
round-trip encrypt/decrypt; chave errada falha; ciphertext adulterado falha; nonce diferente a cada chamada; mesmo KDF+salt → mesma chave, salt diferente → chave diferente; troca de AAD falha; backup exportar→importar idempotente; senha errada no import falha; erro serializado não vaza segredo.

## Crates
`argon2`, `chacha20poly1305`, `rand` (`OsRng`), `zeroize` (derive), `secrecy`, `subtle`. Justifique `aes-gcm` ou SQLCipher só se houver requisito específico (SQLCipher complica build cross-platform; criptografia por campo + metadados mínimos em claro é o padrão).
