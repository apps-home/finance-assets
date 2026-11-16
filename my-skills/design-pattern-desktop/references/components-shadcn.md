# Componentização com shadcn/ui (Vite + Tailwind v4)

Padrão único para todo app: **shadcn é a base de `shared/ui`; features só compõem.** Isso evita CSS ad-hoc e mantém todos os apps com a mesma cara e API.

## Instalação (uma vez por projeto)
Pré-requisitos já feitos no scaffold: Tailwind v4 com `@tailwindcss/vite`, alias `@/*` no `tsconfig` e no `vite.config.ts`.
```bash
bunx --bun shadcn@latest init        # style: new-york, base color: neutral, CSS variables: yes
bunx --bun shadcn@latest add button input label textarea select checkbox switch badge dialog sheet dropdown-menu tooltip tabs separator scroll-area skeleton sonner command
```
Confirme em `components.json`: `"aliases": { "components": "@/shared/ui", "ui": "@/shared/ui", "utils": "@/shared/lib/utils", "lib": "@/shared/lib", "hooks": "@/shared/hooks" }` — ajuste os aliases **antes** do primeiro `add` para os arquivos caírem em `src/shared/ui` e `cn()` em `src/shared/lib/utils.ts`. Se a CLI mudar de interface, siga a doc atual do shadcn (`ui.shadcn.com/docs/installation/vite`) em vez deste comando literal.
Adicione só os componentes que o app usa (`add` sob demanda).

## Camadas de componente
1. `shared/ui/*` — primitivos shadcn. Podem receber tweaks de tema/variante, **não** conhecimento de domínio. Nunca importar de `features/`.
2. `shared/components/*` — composições genéricas reutilizáveis (ex.: `EmptyState`, `ConfirmDialog`, `PageHeader`, `Titlebar`, `FormField` = Label + control + erro, `DataList`).
3. `features/<x>/components/*` — componentes de domínio compostos a partir de 1 e 2 (`ItemCard`, `ItemForm`). Componente de domínio recebe dados por props ou usa hooks da própria feature.
4. `app/` — layout e providers.

## Regras
- Antes de criar um elemento visual, procure em `shared/ui` e `shared/components`; só crie novo se não existir, e coloque na camada certa.
- Estilo só com tokens (`bg-background`, `text-muted-foreground`, `border`, `primary`), nunca cores hex/`bg-blue-500` soltas. O tema (dark/light + 1 accent) é definido uma vez nas CSS variables de `index.css`.
- Variantes via `cva` (`variant`, `size`); condicionais com `cn()`. Nada de `style={{}}`.
- Ícones só `lucide-react`, tamanho via `size-4`/`size-5`.
- Formulários: `FormField` + `react-hook-form` + `zod`; mensagens de erro abaixo do campo; `aria-invalid` e `aria-describedby`.
- Feedback: `sonner` para toasts de sucesso/erro de mutation; `Dialog` para confirmação destrutiva; `Sheet` para detalhe/edição lateral (bom em janela compacta).
- Busca/paleta de comandos: `Command` (cmdk) em `Dialog`, aberto por `Ctrl/Cmd+K`.
- Acessibilidade vem do Radix: não remova `DialogTitle`/`aria-*`; mantenha foco visível.
- Um componente = um arquivo, nome em PascalCase, arquivo em kebab-case (`item-card.tsx`), exports nomeados.
- Não edite o shadcn "por feature": se precisar de variante nova, adicione em `shared/ui` e use em todos.
- Dark mode: `class` no `<html>`; hook `useTheme` em `shared/hooks` persistindo a escolha nas settings do app (Rust), não em localStorage se houver settings no backend.
