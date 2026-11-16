# Frontend (Vite + React + TS)

## Estrutura
```
src/
  main.tsx                 providers → <App/>
  app/{providers.tsx, App.tsx, layout/}
  features/<feature>/
    api/        <feature>.api.ts     (wrappers tipados do client)  +  keys.ts (query keys)
    hooks/      use-<things>.ts      (useQuery/useMutation, lógica)
    components/ pequenos, só apresentação + composição
    schemas/    zod (formulários); tipo = z.infer
  shared/{api/client.ts, ui/, lib/, types/api.types.ts}
```
Sem React Router se o app tem 1–2 telas: use estado de UI (Zustand) ou renderização condicional. Adicione roteador só com navegação real (use `react-router` em modo hash/memory — nunca BrowserRouter com rotas reais, o protocolo `tauri://` não tem servidor).

## shared/api/client.ts — único ponto com `invoke`
```ts
import { invoke } from "@tauri-apps/api/core";

export type ErrorCode = "VALIDATION_ERROR" | "NOT_FOUND" | "STORAGE_ERROR" | "UNKNOWN_ERROR"; // + os do domínio

export class AppError extends Error {
  constructor(public code: ErrorCode, message: string) { super(message); }
}

export async function command<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  try {
    return await invoke<T>(name, args);
  } catch (err) {
    if (err && typeof err === "object" && "code" in err && "message" in err) {
      const e = err as { code: ErrorCode; message: string };
      throw new AppError(e.code, e.message);
    }
    throw new AppError("UNKNOWN_ERROR", "Ocorreu um erro inesperado.");
  }
}
```
Cada feature declara seus wrappers (`itemsApi.list = () => command<ItemDto[]>("list_items")`). Componentes e hooks só importam `features/*/api`. Lint: regra `no-restricted-imports` bloqueando `@tauri-apps/api/core` fora de `shared/api`.

## Hooks (TanStack Query)
```ts
export const itemKeys = { all: ["items"] as const, list: () => [...itemKeys.all, "list"] as const };

export function useItems() {
  return useQuery({ queryKey: itemKeys.list(), queryFn: itemsApi.list });
}

export function useCreateItem() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: itemsApi.create,
    onSuccess: () => qc.invalidateQueries({ queryKey: itemKeys.all }),
  });
}
```
`QueryClient` com `refetchOnWindowFocus: false` (backend local, dados só mudam por ações do usuário), `retry: false` para erros de domínio. Erros de mutation → toast/mensagem inline usando `AppError.message`.

## Formulários
`react-hook-form` + `zodResolver` quando há >3 campos; senão `useState`. Zod valida UX; **a validação real é no Rust**.

## UI/UX desktop
- Estados explícitos em toda tela de dados: carregando (skeleton), vazio (com ação), erro (com retry), conteúdo.
- Teclado: foco visível, `Esc` fecha modal/drawer, `Ctrl/Cmd+K` busca, `Enter` confirma; atalhos via um `useHotkey` central.
- Seleção de texto desabilitada no chrome da UI (`select-none`), habilitada em conteúdo.
- Titlebar própria (se `decorations:false`): região `data-tauri-drag-region`, botões chamando `getCurrentWindow().minimize()/close()` (ou commands próprios) — requer permissões em capabilities.
- Tema: classe `dark` no `<html>`, tokens CSS em `index.css` (`--bg`, `--fg`, `--accent`…), um único accent. Respeitar `prefers-color-scheme` no primeiro uso.
- Animação (`framer-motion`) só se pedido; 120–200 ms.
- Componentes: sempre shadcn em `shared/ui`, composições em `shared/components` — padrão completo em `components-shadcn.md`.

## Regras
- Sem `any`; sem `invoke` em componente; sem dados sensíveis em Zustand/localStorage/query cache (use `gcTime: 0` e estado local para valores revelados).
- Tipos de `api.types.ts` espelham 1:1 os DTOs Rust (camelCase).
- Arquivos de componente < ~150 linhas; extraia hook quando houver lógica.

## UX de janela e estados (extra)
- Janela com `visible: false` e `getCurrentWindow().show()` quando o primeiro render estiver pronto — evita o flash branco. Persistir tamanho/posição (`window-state`) se o usuário espera.
- Densidade: ícones 16–18 px, espaçamento múltiplo de 4 px, hit area mínima 32 px; fontes Inter + mono (JetBrains Mono) para valores técnicos.
- Animações 100–200 ms respeitando `prefers-reduced-motion`; nada que atrase a ação.
- Estrutura lista + detalhe: header com busca (`Ctrl+K`) → chips de filtro → lista → detalhe em `Sheet`. Evite telas profundas em janela pequena.
- Toda feature trata: vazio (com ação sugerida), carregando (skeleton), erro (mensagem pelo `code` + tentar de novo), bloqueado. Ações destrutivas: toast com desfazer ou confirmação.
- Acessibilidade: contraste AA, label em todo input, `aria-live` nos toasts, atalhos documentados na UI.
- Textos curtos, no idioma do usuário, dizendo o que aconteceu e o que fazer.
- Na camada `api/`, a UI trata erro pelo `AppError.code`, nunca pelo texto.
