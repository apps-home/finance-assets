# Arquitetura Rust em camadas

Regra de dependência: `commands → application → domain ← infrastructure`. `domain` não importa `tauri`, `rusqlite` nem `serde_json` de transporte.

## domain/
- `entities/` — structs de negócio com construtores que validam (`Item::new(...) -> Result<Self, DomainError>`). Invariantes vivem aqui, não nos commands.
- `value_objects/` — tipos que embrulham primitivos com regra (`Email`, `Money`, `Slug`). Newtype + `TryFrom<String>`.
- `repositories/` (ou `ports/`) — **traits** `Send + Sync` por agregado: `trait ItemRepository { fn list(&self) -> Result<Vec<Item>, DomainError>; ... }`. Serviços externos também são traits (`Clock`, `Notifier`, `ClipboardService`).
- `errors.rs` — um enum `DomainError` (thiserror) e o `CommandError` serializável:

```rust
#[derive(Debug, thiserror::Error)]
pub enum DomainError {
    #[error("not found")] NotFound,
    #[error("validation: {0}")] Validation(String),
    #[error("storage: {0}")] Storage(String),      // detalhe interno, nunca vai ao frontend
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct CommandError { pub code: &'static str, pub message: String }

impl From<DomainError> for CommandError {
    fn from(e: DomainError) -> Self {
        match e {
            DomainError::NotFound => Self { code: "NOT_FOUND", message: "Item não encontrado.".into() },
            DomainError::Validation(m) => Self { code: "VALIDATION_ERROR", message: m },
            DomainError::Storage(_) => Self { code: "STORAGE_ERROR", message: "Erro interno de armazenamento.".into() },
        }
    }
}
```
Regra: variantes com detalhe interno viram mensagem genérica; só `Validation` repassa texto (e ele nunca contém dados sensíveis). Cada `code` novo deve entrar no union `ErrorCode` do TS.

## application/
Um arquivo por caso de uso. Input/Output são DTOs tipados (`dtos/`), `Deserialize` no input e `Serialize` no output, `#[serde(rename_all = "camelCase")]`.
```rust
pub struct CreateItemUseCase;

impl CreateItemUseCase {
    pub fn execute(repo: &dyn ItemRepository, input: CreateItemInput) -> Result<ItemDto, DomainError> {
        let item = Item::new(input.title, input.tags)?;

        repo.save(&item)?;

        Ok(ItemDto::from(item))
    }
}
```
Sem estado interno; dependências entram por parâmetro. Operações assíncronas (rede, I/O longo) → `async fn execute` e command `async`.

## infrastructure/
- `storage/` — `connection.rs` (abre DB em `app_data_dir`, `PRAGMA foreign_keys=ON`, `journal_mode=WAL`), `migrations.rs` (lista versionada, tabela `schema_migrations`, idempotente, cada migração em transação), `mappers.rs` (row ↔ entidade), `sqlite_repository.rs` (impl das traits). Erros do rusqlite viram `DomainError::Storage(e.to_string())`.
- Conexão: `Mutex<Connection>` dentro do repositório é suficiente para app desktop; não use pool.
- Datas em ISO-8601 UTC (`chrono`), ids `uuid` v4 como TEXT.
- Outras pastas conforme necessidade: `crypto/`, `clipboard/`, `http/`, `filesystem/`.

## commands/ + state
```rust
pub struct AppState {
    pub items: Arc<dyn ItemRepository>,
    pub settings: Arc<dyn SettingsRepository>,
    // sessão/estado mutável de runtime:
    pub session: Mutex<Option<Session>>,
}

// helper que evita repetir lock().unwrap() e trata mutex envenenado
impl AppState {
    pub fn with_session<T>(&self, f: impl FnOnce(&mut Session) -> Result<T, DomainError>) -> Result<T, CommandError> {
        let mut guard = self.session.lock().map_err(|_| CommandError::internal())?;
        let session = guard.as_mut().ok_or(DomainError::Locked)?;   // só se o app tem noção de sessão

        f(session).map_err(CommandError::from)
    }
}

#[tauri::command]
pub fn create_item(state: State<AppState>, input: CreateItemInput) -> Result<ItemDto, CommandError> {
    CreateItemUseCase::execute(state.items.as_ref(), input).map_err(Into::into)
}
```
Apps sem conceito de sessão não precisam de `Mutex<Option<Session>>`: `AppState` só com `Arc<dyn Repo>`. Estado mutável de verdade (cache, contadores) → `Mutex`/`RwLock` e segure o lock o mínimo; nunca atravesse `.await` com `std::sync::Mutex` (use `tokio::sync::Mutex` ou solte antes).

Commands: um arquivo por agregado (`item_commands.rs`, `settings_commands.rs`, `window_commands.rs`), reexportados em `commands/mod.rs`. Nome do command = verbo_substantivo em snake_case.

## lib.rs (composition root)
```rust
pub fn run() {
    tauri::Builder::default()
        .plugin(...)
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&dir)?;

            let conn = DatabaseConnection::init(&dir.join("app.sqlite3"))?;
            DatabaseMigrations::run(&conn)?;

            let repo = Arc::new(SqliteRepository::new(conn));
            app.manage(AppState { items: repo.clone(), settings: repo, session: Mutex::new(None) });

            Ok(())      // erros propagam com ?, nada de expect()
        })
        .invoke_handler(tauri::generate_handler![/* todos os commands */])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");   // único expect aceitável
}
```

## Testes Rust
- Unit nos próprios arquivos (`#[cfg(test)] mod tests`) para entidades/value objects/crypto.
- Casos de uso com `InMemoryRepository` implementando a trait (fica em `application` sob `#[cfg(test)]` ou `tests/support/`). Cubra: caminho feliz, validação, não encontrado, permissão/sessão.
- Repositório SQLite: `Connection::open_in_memory()` + migrações; teste CRUD, constraints e que migração roda duas vezes sem erro.
- Integração em `src-tauri/tests/*.rs` usando só a API pública da lib.
- Para erro: teste que `CommandError` serializado **não** contém texto do erro interno.

## Complementos
- **Ports**: se `domain/repositories` crescer, mova traits de serviços (Clock, Clipboard, Fs) para `application/ports/`. Tudo que depende de **tempo, SO ou I/O** entra por trait com fake em teste (`Clock`/`FakeClock` — ver `testing.md`), para testar bloqueio, expiração e auto-lock sem `sleep`.
- **Erros**: `AppError` agrega `DomainError` + infraestrutura (`#[from]`); o `code` é estável (SCREAMING_SNAKE) porque UI e testes reagem a ele, nunca ao texto.
- **Operações pesadas** (crypto, I/O, import/export): command `async` + `tauri::async_runtime::spawn_blocking`, para não congelar a UI.
- **Logs**: `tracing` com níveis; em produção sem dados do usuário.
- **Config do app** (tema, atalhos) em arquivo próprio no `app_data_dir`, nunca misturada com dado sensível sem criptografia.
- **Tipos compartilhados**: `ts-rs` ou `tauri-specta` evitam divergência Rust↔TS; sem geração, um arquivo de DTOs por feature coberto por teste de contrato (`tauri::test`).
- **Persistência**: repositório em memória ao lado do real; se possível, a mesma suíte de testes de contrato roda nos dois.
