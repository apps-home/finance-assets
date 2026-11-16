# Qualidade, README e release

## Frontend
- **Vitest** (`environment: "jsdom"`, `setupFiles: ["./src/test/setup.ts"]` com `@testing-library/jest-dom`). Mock do Tauri: `vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }))` e mocke os wrappers de `features/*/api` nos testes de componente — assim testa-se o fluxo sem Tauri.
- Teste os fluxos principais (listar → criar → erro de validação → estado vazio), não cada componente. Use `userEvent`, queries por role/label.
- ESLint flat config (`typescript-eslint`, `react-hooks`) + `no-restricted-imports` para `invoke`. Prettier. `tsc --noEmit` em strict.

## Rust
Rastreabilidade: `python scripts/check_rule_coverage.py` (ver `testing.md`) roda no CI.

`cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`. Rode dentro de `src-tauri`. Tarefa de CI separada e mais rápida que o build de release.

## README (obrigatório, curto)
Descrição, pré-requisitos por SO (Rust, bun/node, libs Linux: `libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf libssl-dev libxdo-dev build-essential`), tabela de scripts (`dev`, `build`, `test`, `lint`, `tauri build`), estrutura de pastas em 10 linhas, notas de segurança/decisões, como gerar o instalador.

## Bundle (instaladores)
`bundle.targets` em `tauri.conf.json` precisa casar com os SOs que o `release.yml` realmente builda — ferramenta ausente quebra o build:

| SO do runner | targets válidos | Observação |
|---|---|---|
| Linux (ubuntu-22.04) | `deb`, `rpm`, `appimage` | `appimage` precisa de `patchelf`/FUSE; use ubuntu-22.04 (glibc mais antigo = mais compatível) |
| Windows | `nsis` (recomendado, .exe), `msi` | `msi` usa WiX, só Windows |
| macOS | `app`, `dmg` | assinatura/notarização exigem certificado Apple; sem isso o usuário vê aviso do Gatekeeper — avise |

Um único `targets: ["deb","appimage","nsis","msi"]` funciona porque o Tauri ignora no SO atual os alvos que não se aplicam; se der erro, restrinja. Metadados que aparecem no instalador: `productName`, `version`, `identifier`, `bundle.publisher`, `shortDescription`, `longDescription`, `category`, `copyright`, `icon`. Windows: `bundle.windows.nsis.installMode` (`currentUser` evita pedir admin), `webviewInstallMode` (`downloadBootstrapper` padrão). Sem assinatura de código o Windows mostra SmartScreen — avise o usuário.

## CI e release (templates prontos)
Copie e ajuste, não reescreva:
- `assets/ci.yml` → `.github/workflows/ci.yml` (push/PR): job `frontend` (lint → test → build) e job `rust` (fmt → clippy → test). Note o `mkdir -p dist`: `tauri::generate_context!` falha se `frontendDist` não existir.
- `assets/release.yml` → `.github/workflows/release.yml` (tag `v*` + `workflow_dispatch`): matriz Linux + Windows (+ macOS comentado), `tauri-action` criando **release em rascunho**. Substitua `__APP_NAME__`, e troque `setup-bun` por `setup-node` se o repo não usa bun. `--frozen-lockfile` exige o lockfile commitado.
- Fluxo de release: atualizar versão nos 3 arquivos → commit → `git tag vX.Y.Z && git push --tags` → revisar o rascunho no GitHub → publicar. Nunca crie tag/push sem o usuário pedir.
- Updater (opcional): exige `TAURI_SIGNING_PRIVATE_KEY` nos secrets e `createUpdaterArtifacts: true`; só se o usuário quiser auto-update.

## Versão e ícones
Versão única: `package.json`, `src-tauri/Cargo.toml` e `tauri.conf.json` sincronizados. Ícones: ver `references/icons.md`.

## Build local
`bun tauri build` → `src-tauri/target/release/bundle/`. Em Linux só saem `deb`/`rpm`/`appimage`; `nsis`/`msi` só no Windows (CI cobre). Diga isso ao usuário.

## Definição de pronto
Ver checklist em `SKILL.md`. Rode os comandos e **reporte o resultado real**; se algo não pôde ser executado (ex.: build Windows em Linux), diga explicitamente.
