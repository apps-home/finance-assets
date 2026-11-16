---
name: design-pattern-desktop
description: Diretrizes e scaffold para criar apps desktop com Tauri 2 + Rust + Vite/React/TypeScript, com arquitetura limpa em camadas (domain/application/infrastructure/commands), frontend por features, camada api única sobre invoke, erros serializáveis, hardening de segurança, testes, lint e CI de release. Use SEMPRE que o usuário pedir para criar, iniciar, estender ou refatorar um app desktop, app Tauri, ou mencionar Tauri, src-tauri, commands Rust, tauri::State, instalador NSIS/MSI/deb, bandeja do sistema, atalho global ou janela customizada — mesmo que descreva só o que o app faz ("quero um app desktop para X") sem citar a stack. O usuário descreve apenas o domínio do app; esta skill entrega toda a parte repetitiva.
---

# Design Pattern — Apps Desktop (Tauri 2 + Rust + Vite/React)

Objetivo: o usuário diz **o que** o app faz; você entrega **tudo o que é repetitivo** (estrutura, hardening, erros, API, testes, lint, CI) já no padrão, e só gasta energia no domínio. Extraída do app Vault (`/home/lucas.dias/personal-apps/Vault`), com os pontos fracos dele já corrigidos.

Combine com `/design-pattern-frontend` e `/design-pattern-backend` apenas para convenções de estilo gerais (inglês no código, espaçamento arejado). Os padrões Next.js/NestJS deles **não** se aplicam aqui: sem Next, sem SSR, sem `nuqs`.

## Regras gerais

- Código em **inglês**; textos de UI no idioma do usuário (padrão pt-BR).
- Código com linhas em branco onde faz sentido (entre guard clauses, retornos, blocos lógicos).
- **Sem dependência sem justificar.** Prefira std/crates já listadas; diga por que adicionou cada nova.
- Conflito entre requisito e segurança → segurança vence, avise o usuário.
- Questione decisões que pareçam erradas (arquitetura, segurança, escopo) em vez de só executar; não deixe TODO silencioso — diga o que ficou de fora.
- Se o pedido contradiz uma regra confirmada, aponte o conflito e atualize regra e teste primeiro, só depois o código.
- Nunca altere um teste só para fazê-lo passar sem a regra ter mudado.
- Nunca logar dados sensíveis (valores, tokens, caminhos de usuário em erro).
- Gerenciador de pacotes: use o que já existir no repo (`bun.lock` → bun, `pnpm-lock.yaml` → pnpm, senão npm). Em repo novo, pergunte ou use bun.

## Fluxo de trabalho

0. **Regras de negócio primeiro** (app novo ou feature nova): proponha as regras (validações, invariantes, estados, limites, efeitos colaterais, erros esperados) com IDs estáveis `RN-001…` em `docs/BUSINESS_RULES.md` (template em `assets/BUSINESS_RULES.template.md`; copie também `scripts/check_rule_coverage.py` para o `scripts/` do projeto, pois o `ci.yml` o chama) e peça confirmação. Regra errada gera teste errado e código errado com cara de certo. Em projeto existente sem o arquivo, crie-o a partir do comportamento atual antes de mexer no código.
1. **Interpretar o pedido** e preencher o *App Brief* (abaixo). Deduza o que for óbvio e faça as perguntas obrigatórias (próxima seção) numa única chamada de AskUserQuestion. Não pergunte o que tem default.
2. **Propor, antes de codar** (só em app novo): árvore de pastas + schema de dados + lista de commands. Aguarde confirmação — pedir revisão do desenho é barato, refazer é caro. Se o usuário já disse "pode ir"/"sem confirmar", pule.
3. **Implementar em etapas verificáveis**, regra por regra em ciclo **teste primeiro** (escreva o teste com o ID `RN-xxx` no nome, veja falhar, implemente o mínimo, veja passar — `references/testing.md`), rodando `cargo test`/`tsc` ao fim de cada etapa:
   - (a) scaffold + hardening → `references/tauri-setup.md`
   - (b) domínio + erros + traits → `references/rust-architecture.md`
   - (c) infraestrutura (storage/serviços) + casos de uso + testes Rust
   - (d) commands + `AppState` + registro no `lib.rs`
   - (e) camada `api/` + tipos + features de UI → `references/frontend.md` + `references/components-shadcn.md`
   - (f) recursos de desktop (bandeja, atalho global, auto-lock, clipboard, multi-janela) → `references/desktop-features.md`
   - (g) ícone → `references/icons.md`; testes de frontend, lint, README, bundle, `ci.yml` e `release.yml` → `references/quality-and-release.md` (templates em `assets/`)
4. **Ao fim de cada etapa**: 3–5 linhas com decisões tomadas e riscos remanescentes.

## Perguntas obrigatórias (só em app novo; pule as que o pedido já responde)

Faça-as juntas, numa só rodada, com a recomendação como primeira opção:

1. **Banco de dados** — SQLite (recomendado: embutido, arquivo único, zero setup, `rusqlite`) · SQLite + criptografia (SQLCipher ou por campo, se há dados sensíveis) · Postgres/MySQL remoto (só se o app é cliente de um servidor; exige rede, `sqlx`/`tokio-postgres`, CSP e tratamento offline) · Sem banco (apenas JSON de configuração). Se não for SQLite, a trait de repositório continua igual — só muda `infrastructure/storage`.
2. **Dados sensíveis/criptografia?** (decide se `secure-apps.md` entra)
3. **Rede?** offline / consome API / sincroniza
4. **Janela e extras**: padrão normal, compacta sem moldura, bandeja, atalho global
5. **Plataformas do instalador**: Linux+Windows (padrão) / +macOS

## App Brief (preencher com as respostas + defaults)

| Campo | Default se não dito |
|---|---|
| Nome / identifier | `com.<user>.<app>` com user do git |
| Entidades de domínio | inferir do pedido |
| Armazenamento | resposta da pergunta 1; default SQLite via `rusqlite` (bundled) |
| Dados sensíveis? | não; se sim → `references/secure-apps.md` |
| Rede | offline (CSP sem `connect-src` remoto) |
| Janela | 1 janela, 1000×700, decorada; compacta/sem moldura só se pedido |
| Bandeja / atalho global / auto-start | desligados, ative só se pedido |
| Plataformas | Linux + Windows (macOS se pedido) |
| UI | **shadcn/ui sempre** (Tailwind v4 + Radix + lucide), padrão em `references/components-shadcn.md` |
| Ícone do app | gerar sempre (`references/icons.md`) |
| Bundle/CI | `bundle.targets` por SO + `release.yml` e `ci.yml` de `assets/` |
| Tema | dark padrão + light |

## Arquitetura (resumo — detalhes em references/)

**Rust `src-tauri/src`** — dependências apontam sempre para dentro:
```
domain/          entidades, value objects, erros, TRAITS de repositório/serviço (zero Tauri, zero SQL)
application/     casos de uso (struct + execute) com input/output tipados, session, dtos
infrastructure/  implementações das traits: storage/, crypto/, clipboard/, ... (aqui entra rusqlite, plugins)
commands/        camada fina: extrai State → chama caso de uso → mapeia erro. ZERO regra de negócio
lib.rs           composition root: constrói infra, injeta em AppState, registra plugins e handlers
```
Casos de uso recebem `&dyn Trait`, não tipos concretos — é isso que permite testar com repositório em memória sem subir Tauri.

**Frontend `src`**:
```
app/        providers (QueryClient, tema), layout, roteamento (só se houver >1 tela real)
features/<dominio>/{components,hooks,api,schemas}
shared/     api/client.ts (único lugar com invoke), ui/, lib/, types/
```
Componentes **nunca** chamam `invoke`; passam por `features/*/api` → `shared/api/client.ts`. Estado de servidor = TanStack Query; estado de UI efêmero (modal aberto, filtro) = Zustand ou `useState`. Segredos/dados sensíveis nunca em store global.

**Contrato Rust↔TS**: structs `serde` com `rename_all = "camelCase"` nos DTOs de entrada/saída, erro único `{ code, message }`, e tipos TS espelhados em `shared/types/api.types.ts`. Mudou um DTO Rust → atualize o tipo TS no mesmo passo. (Opcional: `specta`/`tauri-specta` para gerar tipos, só se o app tiver >15 commands; justifique.)

## Checklist de qualidade antes de dar por pronto

- [ ] `docs/BUSINESS_RULES.md` confirmado e `python scripts/check_rule_coverage.py --rules docs/BUSINESS_RULES.md --tests src-tauri/src src-tauri/tests src` sem regra descoberta
- [ ] `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test` passam
- [ ] `tsc --noEmit` (strict), ESLint, Prettier, `vitest run` passam
- [ ] CSP restritiva, capabilities mínimas, devtools fora do release (ver `tauri-setup.md`)
- [ ] Nenhum `unwrap()`/`expect()` em caminho de command; nenhum `lock().unwrap()` repetido (use o helper `with_*` de `rust-architecture.md`)
- [ ] Erros não vazam detalhes internos (paths, SQL, mensagens de crates)
- [ ] Todo command novo: registrado em `generate_handler!`, com wrapper em `api/`, tipo TS e permissão (se usar plugin)
- [ ] README com scripts: dev, build, test, lint
- [ ] Ícone do app gerado (`tauri icon`) e visível na janela, bandeja e instalador
- [ ] `bundle.targets` coerente com os SOs da matriz do `release.yml`; `ci.yml` e `release.yml` copiados de `assets/` com o nome do app
- [ ] UI só com componentes de `shared/ui` (shadcn) e tokens de tema

## Armadilhas conhecidas (aprendidas no Vault)

- `lock().unwrap()` copiado em cada command → centralize num helper; mutex envenenado não pode derrubar o app.
- `expect()` no `setup` derruba o app sem mensagem útil → retorne `Err` do `setup` (`Box<dyn Error>`).
- `panic = "abort"` no release some com backtrace e impede `catch_unwind`; ok para segurança, mas garanta que tarefas em background tratam erros.
- Args de command: Tauri converte `camelCase` (JS) → `snake_case` (Rust) automaticamente nos *argumentos* de topo; campos *dentro* de structs seguem o `serde`. Seja consistente: structs com `#[serde(rename_all = "camelCase")]`.
- `tauri.conf.json` sem `security.csp` = sem proteção. Em dev, o Vite precisa de `connect-src ws://localhost:1420`; use `devCsp`.
- Janela sem moldura (`decorations: false`) exige `core:window:allow-start-dragging` e botões próprios, senão não arrasta/fecha.
- Fechar para bandeja: intercepte `CloseRequested` + `prevent_close()` + `hide()`; senão o app morre.

## Quando ler cada referência

- Iniciando projeto ou mexendo em config → `references/tauri-setup.md`
- Escrevendo domínio/casos de uso/commands/testes Rust → `references/rust-architecture.md`
- Escrevendo UI, hooks, client de API → `references/frontend.md`
- Bandeja, atalho global, auto-lock, clipboard, janelas, updater → `references/desktop-features.md`
- App guarda segredos/credenciais/dados pessoais → `references/secure-apps.md`
- UI/componentes → `references/components-shadcn.md`
- Ícone do app → `references/icons.md`
- Regras de negócio e testes (RN-xxx, fakes, proptest, mockIPC, pirâmide) → `references/testing.md`
- Testes, lint, README, bundle, CI, release → `references/quality-and-release.md` (+ `assets/ci.yml`, `assets/release.yml`)
