# AGENTS.md — Finance Assets Monorepo

> Context file for AI coding assistants working on this unified monorepo.

@apps/service/AGENTS.md
@apps/web/AGENTS.md
@packages/lib-finance-assets-db/AGENTS.md
@packages/lib-auth/AGENTS.md
@packages/lib-ui/AGENTS.md

---

## 1. Project Overview

**Finance Assets** is a personal wealth management and investment tracking platform organized as a **pnpm monorepo workspace**.

### Workspace Structure

```
finance-assets/
├── apps/
│   ├── service/           # NestJS Backend API (port 3333)
│   └── web/               # Next.js 16 App Router Frontend (port 3000)
├── packages/
│   ├── config/           # Shared Biome/TS configuration (@finance-assets-web/config)
│   ├── env/              # Environment variable schemas (@finance-assets-web/env)
│   ├── lib-auth/         # Better Auth: createAuth, Next helpers, React client, NestJS guard (git submodule: @lib/auth)
│   ├── lib-finance-assets-db/ # Finance schema, migrations and Prisma client (git submodule: @lib/finance-assets-db)
│   └── lib-ui/           # Design system tokens + shadcn components (git submodule: @lib/ui)
├── .github/
│   └── workflows/
│       ├── deploy-service.yml # CI/CD for API (GHCR build + SSH deploy to Oracle VM)
│       └── deploy-web.yml     # CI/CD for Web (GHCR build + SSH deploy to Oracle VM)
├── pnpm-workspace.yaml   # Workspace configuration and shared catalogs
├── biome.json            # Root linter/formatter config
├── scripts/check-version.mjs # Version & submodule catalog mismatch checker
└── package.json
```

---

## 2. Key Technologies

| Layer | Technology |
|---|---|
| **Frontend Framework** | **Next.js 16** (App Router, React 19) |
| **Backend Framework** | **NestJS 12** (Modular Architecture, BullMQ, Redis) |
| **Database & ORM** | **PostgreSQL** with **Prisma 7** (`packages/lib-finance-assets-db`) |
| **Styling** | **Tailwind CSS v4**, `tw-animate-css`, shadcn/ui |
| **State & Data Fetching**| `@tanstack/react-query`, `@tanstack/react-form`, `nuqs` |
| **Authentication** | **Better Auth** via `@lib/auth` |
| **Storage** | **Cloudflare R2** |
| **Quality & Linter** | **Biome** (tabs, single quotes, no semicolons) |
| **Package Manager** | **pnpm** (workspace monorepo with catalog) |

---

## 3. Workflow & CI/CD Conventions

- Deploys run on push to `main` (with path filters) or manual trigger via `workflow_dispatch`.
- Builds are created via Docker with root context (`context: .`).
- Images are published to GitHub Container Registry (`ghcr.io`).
- **Checkout das libs privadas:** o `actions/checkout` usa o secret `SUBMODULES_TOKEN` (token fine-grained, Contents: Read-only
  nos apps e nas libs). **Ele vence em 04/12/2027**: depois disso o checkout falha com `repository 'https://github.com/apps-home/lib-...' not found`.
  Regenere o token e salve com `gh secret set SUBMODULES_TOKEN --repo apps-home/<repo>` no finance-assets e no my-car-tracker.
- **O repositório do app precisa ser público:** a org `apps-home` está no plano Free, que não entrega secrets e variáveis da
  organização a repositórios privados (o login no `ghcr.io` falha com `Password required`). As libs continuam privadas.
  Detalhes no cabeçalho de `.github/workflows/deploy-*.yml`.
