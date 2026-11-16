# Scaffold e hardening (Tauri 2 + Vite)

## Criar o projeto
```bash
bun create tauri-app <name> --template react-ts --manager bun --yes   # ou npm/pnpm
cd <name>
bun add @tanstack/react-query zustand zod clsx tailwind-merge lucide-react
bun add -d tailwindcss @tailwindcss/vite vitest @testing-library/react @testing-library/user-event @testing-library/jest-dom jsdom eslint prettier
```
Se o diretório já tem projeto, não recrie: adapte. Remova assets de exemplo (`react.svg`, `tauri.svg`, `vite.svg`, `App.css`, `greet`).

## `vite.config.ts` essencial
Porta fixa `1420`, `strictPort: true`, `clearScreen: false`, `server.watch.ignored: ["**/src-tauri/**"]`, alias `@ → src`, plugin `@tailwindcss/vite`. `tsconfig`: `"strict": true`, `noUncheckedIndexedAccess: true`, paths `@/*`.

## `Cargo.toml` base
```toml
edition = "2021"                       # 2024 só se toolchain do CI for >= 1.85
[lib] name = "<app>_lib"; crate-type = ["staticlib","cdylib","rlib"]   # lib.rs exporta run(); main.rs só chama
[dependencies]
tauri = { version = "2", features = [] }          # "tray-icon" só se usar bandeja
serde = { version = "1", features = ["derive"] }
serde_json = "1"
thiserror = "2"
uuid = { version = "1", features = ["v4", "serde"] }
chrono = { version = "0.4", features = ["serde"] }
rusqlite = { version = "0.37", features = ["bundled"] }   # se houver storage
[profile.release]
codegen-units = 1; lto = true; opt-level = 3; panic = "abort"; strip = true
```
Plugins só os usados: `tauri-plugin-clipboard-manager`, `-global-shortcut`, `-dialog`, `-fs`, `-opener`, `-updater`, `-single-instance`, `-autostart`. Cada plugin = `.plugin(...)` no `lib.rs` **e** permissão em `capabilities/`.

## `tauri.conf.json`
```jsonc
{
  "identifier": "com.<user>.<app>",
  "build": { "beforeDevCommand": "bun run dev", "devUrl": "http://localhost:1420",
             "beforeBuildCommand": "bun run build", "frontendDist": "../dist" },
  "app": {
    "withGlobalTauri": false,                       // nunca expor window.__TAURI__
    "windows": [{ "label": "main", "title": "<App>", "width": 1000, "height": 700,
                  "minWidth": 640, "minHeight": 480, "center": true }],
    "security": {
      "csp": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: asset:; connect-src 'self' ipc: http://ipc.localhost",
      "devCsp": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self' ipc: http://ipc.localhost ws://localhost:1420 http://localhost:1420"
    }
  },
  "bundle": { "active": true, "targets": ["deb", "appimage", "nsis", "msi"], "icon": ["icons/32x32.png","icons/128x128.png","icons/128x128@2x.png","icons/icon.icns","icons/icon.ico"] }
}
```
- App com rede: adicione só os hosts necessários em `connect-src`, nunca `*`.
- Janela compacta/sem moldura: `"decorations": false, "shadow": true` + `Titlebar` própria (ver `frontend.md`).
- Dados sensíveis na tela: `"contentProtected": true`.
- Fontes: empacote localmente (`@fontsource/*`), nada de Google Fonts (CSP + offline).
- `targets`: restrinja ao que o CI realmente gera por SO (Linux: deb/appimage; Windows: nsis/msi); `"all"` quebra build em SO sem ferramenta.

## `capabilities/default.json` (privilégio mínimo)
Comece só com `core:default` e adicione **uma permissão por necessidade real**. Exemplos: janela customizada → `core:window:allow-minimize`, `allow-close`, `allow-start-dragging`, `allow-hide`, `allow-show`, `allow-toggle-maximize`; clipboard → `clipboard-manager:allow-write-text`; atalho → `global-shortcut:allow-register|unregister|is-registered`; diálogo → `dialog:allow-open|allow-save`. Nunca `fs:default` amplo nem `shell:allow-execute`; se precisar de arquivo, prefira fazer no Rust (command) com caminho validado.

## `main.rs`
```rust
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
fn main() { <app>_lib::run() }
```

## devtools
Em Tauri 2 o devtools só existe em debug, a menos que a feature `devtools` esteja ligada no `tauri` — **não ligue** feature `devtools` em release.

## Scripts do `package.json`
`dev` (vite), `build` (`tsc --noEmit && vite build`), `tauri`, `test` (`vitest run`), `lint` (`eslint . && tsc --noEmit`), `format` (`prettier -w .`), `rust:check` (`cargo fmt --check && cargo clippy -- -D warnings` em `src-tauri`), `rust:test` (`cargo test`).

## Segurança geral (vale para todo app, não só os de segredo)
- Trate o WebView como não confiável: se houver XSS, o estrago é o que o Rust expõe. Sem `dangerouslySetInnerHTML` com dado não sanitizado, sem iframe/conteúdo remoto.
- Valide e normalize **toda** entrada nos commands (tamanho, formato, enum). Caminhos vindos da UI: nunca concatenar; usar diálogo nativo, canonicalizar e checar path traversal.
- Escrita de arquivos importantes de forma atômica (temporário + rename).
- Erros ao frontend sem paths, SQL ou stack trace; nada sensível em panic messages.
- Chave de proteção do app: preferir o cofre do SO (`keyring`) a arquivos.
- CI: `cargo audit`/`cargo deny` e `npm|bun audit`; lockfiles commitados; justificar cada crate/pacote novo.
- `single-instance` quando o app não deve abrir duas vezes; updater só com assinatura e chave privada fora do repo.
- Antes de dar por pronto: onde um dado pode vazar? (log, erro, estado global, clipboard, arquivo temporário, captura de tela, crash dump). Liste os riscos residuais ao usuário.
