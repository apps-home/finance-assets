---
name: design-pattern-frontend
description: Fornece diretrizes e melhores práticas para implementar novos recursos (features) no frontend do projeto (Next.js/React-Query). Deve ser usado ao criar ou atualizar novos componentes, páginas de rotas, hooks, APIs ou tipos no frontend.
---

# Diretrizes de Arquitetura de Módulos (Frontend)

Este documento descreve o padrão de arquitetura utilizado no frontend do projeto. Siga este padrão rigorosamente ao criar novos recursos ou componentes.

## Stack e regras gerais (seguir rigorosamente)

*   **Idioma do Código**: Todo o código (nomes de variáveis, funções, hooks, tipos, tabelas, banco, DTOs, etc.) deve ser escrito em **inglês**.
*   **Mobile first:** Nossas aplicações são utilizadas em sua maioria por noteboook e mobile, então esse deve ser o foco já que é o acesso para o nosso público alvo. 
*   **Rotas e Entidades**: Os nomes de rotas públicas e entidades de visualização direta do usuário final podem ser em **português** (ex: `/app/produtos` e `SGVR | Produtos`).
*   **Espaçamento**: Faça o código com bons espaçamentos e não tudo colado (apenas os códigos que fazem sentido em pular linha).
*   **Requisições**: Sempre que possível, priorize requisições em server components (sempre em rotas [id] que buscam a entidade). Use client components apenas quando necessário (ex: tabelas interativas, modais, etc.).
*   **Search Params e Filtros**:
    1. `search` pode ser mantido como estado local (`useState`), utilizando `useDebounce` na busca textual.
    2. `page` e `perPage` devem ser gerenciados via **`nuqs`** (`useQueryState`), mantendo-os sincronizados na URL.
    3. **Todos os demais filtros** (ex: `status`, `categoria`, `tipo`, `filialId`, `datas`, `sort`, etc.) devem ser obrigatoriamente gerenciados via **`nuqs`** (`useQueryState`), mantendo-os sincronizados na URL.
*   **Componentes Oficiais**: SEMPRE priorize componentes de `@terraviva/ui/[component]` e campos de `@terraviva/forms`. Importe sempre pelo caminho específico do componente.
*   **Integridade Visual e Design Corporativo**:
    1. Preze pela integridade visual: se em uma tela os filtros possuem Input com Label, em outra tela JAMAIS coloque apenas o Input sem Label — mantenha o padrão uniforme em todo o sistema.
    2. Este é um sistema corporativo: mantenha um design sóbrio e limpo. Nunca utilize paletas coloridas ad-hoc ou modelos visuais cheios de ícones decorativos desnecessários.
    3. Nunca utilize `font-mono`.
    4. Nunca customize a estilização nem sobrescreva classes nos Badges da `@terraviva/ui`. Utilize estritamente as `variant` disponíveis (`default`, `destructive`, `outline`, `secondary`).
*   **Input Date**: O componente `DatePicker` (importado como default import de `@terraviva/ui/date-picker`) deve ser usado obrigatoriamente em vez do `<input type="date">` nativo. Ele já vem configurado com padrão brasileiro e validações necessárias.
*   **Responsividade**: Sempre pense em criar componentes responsivos, os usuários usam em sua maioria notebooks e mobiles.
*   **Button**: O componente `<Button>` da `@terraviva/ui` aceita ícones via propriedades `leftIcon` e `rightIcon` passando diretamente a string do ícone (ex: `<Button leftIcon="plus">Novo</Button>`, `<Button leftIcon="trash-can" variant="destructive">Excluir</Button>`). Nunca passe elementos JSX soltos como ícones.
*   **IconButton**: O componente `<IconButton>` da `@terraviva/ui` deve ser usado SEMPRE que for necessário um botão que contenha apenas um ícone. Exemplo de uso: `<IconButton icon="plus" />`. Nunca passe elementos JSX soltos como ícones.
*   **Dialogs e Modais**:
    1. **Formulários e Detalhes Complexos**: Use `<Dialog>` de `@terraviva/ui/dialog` (`DialogContent`, `DialogHeader`, `DialogTitle`) para renderizar formulários, wizards ou telas de detalhe em modal.
    2. **Confirmações, Alertas e Exclusões (Delete)**: NUNCA monte um Dialog manual do zero para confirmações. Utilize os componentes especializados de `@terraviva/ui/dynamic-modal`:
       - `useModal`: Hook oficial para gerenciar estado (`open`, `openModal`, `closeModal`, `onOpenChange`), evitando criar múltiplos `useState(false)`.
       - `ConfirmationModal`: Para confirmação de fluxos e operações de negócio.
       - `DestructiveConfirmationModal`: Para confirmações destrutivas (exclusão/delete), já configurado com variante de perigo e suporte a `isLoading`.
       - `AlertModal`: Para avisos e alertas simples com botão único de fechamento.
       - `DynamicModal`: Para modais altamente flexíveis com lista customizada de ações (`actions: ModalAction[]`).
    3. **Alertas/Avisos Gerais**: Para alertas informativos, de warning ou erro que não estejam dentro de um fluxo de modal, utilize o componente `<Alert>` de `@terraviva/ui/alert`, passando a `variant` adequada (`default`, `destructive`, `outline`, `warning`). Evite criar divs customizadas para simular alertas. O componente `<Alert>` de `@terraviva/ui` possui versões prontas para diferentes cenários:
       - `default`: Aviso padrão.
       - `destructive`: Para avisos de perigo/erro crítico.
       - `warning`: Para avisos de atenção/informativos.
       - `success`: Para alertas de sucesso.
       - `info`: Para avisos informativos.
*   **Reutilização (PROIBIDO criar utils ad-hoc)**: É estritamente **PROIBIDO**: 
    1. Criar funções ou variáveis utilitárias espalhadas em arquivos locais. 
    2. Se for um utilitário, constante, hook ou componente reutilizável em mais de um contexto, coloque-o na pasta `shared/` (`shared/components`, `shared/hooks`, `shared/lib` ou `shared/utils`), que serve justamente para isso.

## 🏢 Estrutura de Diretórios de uma Feature

Cada feature deve ser encapsulada dentro do diretório `/src/features/`:

```text
src/features/[feature-name]/
├── api/                             # Requisições HTTP (Axios)
│   └── [feature-name].api.ts
│
├── components/                      # Componentes visuais locais da feature
│   ├── [ComponentName]Form/         # Pasta do componente de Formulário (Criação/Edição)
│   │   └── index.tsx
│   └── [ComponentName]Table/        # Pasta da tabela de listagem
│       └── index.tsx
│
├── hooks/                           # Integração com React Query (Queries & Mutations)
│   └── use[FeatureName].ts
│
├── types/                           # Tipagens, Enums e DTOs específicos da Feature, praticamente igual os DTO e Entity do backend.
│   └── [feature-name].types.ts
│
└── utils/                           # Utilitários para formatação, cálculos, etc.
    └── [feature-name].utils.ts
```

---

## 🛠️ Padrão de Páginas e Rotas (App Router)

As pastas de rotas dentro de `/src/app/` devem seguir o padrão de delegar a renderização do lado do cliente:
1.  **Server Component (`page.tsx`)**: Arquivo de entrada da rota. Define metadados de SEO e renderiza diretamente o Client Component correspondente.
2.  **Client Component (`[FeatureName]Client.tsx`)**: Centraliza o estado da página (filtros, paginação, modais) e faz a chamada dos hooks da feature.

Exemplo de estrutura de rotas:
```text
src/app/(application)/produtos/
├── page.tsx                         # Server Component principal da página
└── ProdutosClient.tsx               # Client Component com a interface da página
```

---

## 💻 Exemplos de Código por Arquivo

### 1. Types, DTOs e Enums (`src/features/[feature-name]/types/[feature-name].types.ts`)
Define as interfaces de dados, enums e DTOs estendendo os tipos paginados compartilhados.
```typescript
import { ISearchParams } from '@/shared/types/pagination.types'

export enum ProductStatus {
  INACTIVE = 0,
  ACTIVE = 1
}

export interface Product {
  id: string
  code: string
  description: string
  price: number
  status: ProductStatus
  releaseDate?: string | null
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export interface CreateProductDto {
  code: string
  description: string
  price: number
  status?: ProductStatus
  releaseDate?: string | null
}

export type UpdateProductDto = Partial<CreateProductDto>

export interface ProductSearchParams extends ISearchParams {
  description?: string
  status?: number
}
```

---

### 2. Funções de API (`src/features/[feature-name]/api/[feature-name].api.ts`)
Chamadas HTTP isoladas utilizando a instância central do Axios em `@/infrastructure/services/api`.
```typescript
import { api } from '@/infrastructure/services/api'
import { IPaginatedResponse } from '@/shared/types/pagination.types'
import {
  CreateProductDto,
  Product,
  ProductSearchParams,
  UpdateProductDto
} from '../types/product.types'

export async function listProducts(
  params?: ProductSearchParams
): Promise<IPaginatedResponse<Product>> {
  const { data } = await api.get('/products', { params })

  return data
}

export async function getProductById(id: string): Promise<{ data: Product }> {
  const { data } = await api.get(`/products/${id}`)

  return data
}

export async function createProduct(
  dto: CreateProductDto
): Promise<{ message: string }> {
  const { data } = await api.post('/products', dto)

  return data
}

export async function updateProduct(
  id: string,
  dto: UpdateProductDto
): Promise<{ message: string }> {
  const { data } = await api.patch(`/products/${id}`, dto)

  return data
}

export async function deleteProduct(id: string): Promise<{ message: string }> {
  const { data } = await api.delete(`/products/${id}`)

  return data
}

//Função genérica para buscar todos os produtos nos SelectAsync e MultiSelectAsync
export async function fetchProducts(
  params?: ProductSearchParams
): Promise<Product[]> {
  const result = await listProducts(params)
  return result.data
}
```

---

### 3. Integração com React Query (`src/features/[feature-name]/hooks/use[FeatureName].ts`)
Definição dos Hooks reutilizáveis do React Query (`useQuery` e `useMutation`). Sempre realize a invalidação das chaves de consulta no sucesso de mutações.
```typescript
'use client'

import { useMutation, useQuery } from '@tanstack/react-query'
import { queryClient } from '@/shared/contexts/QueryProvider'
import {
  createProduct,
  deleteProduct,
  getProductById,
  listProducts,
  updateProduct
} from '../api/products.api'
import type {
  CreateProductDto,
  ProductSearchParams,
  UpdateProductDto
} from '../types/product.types'

export const PRODUCTS_QUERY_KEY = 'products'

export function useProducts(params?: ProductSearchParams) {
  return useQuery({
    queryKey: [PRODUCTS_QUERY_KEY, params],
    queryFn: () => listProducts(params),
    placeholderData: prev => prev
  })
}

export function useProduct(id: string) {
  return useQuery({
    queryKey: [PRODUCTS_QUERY_KEY, id],
    queryFn: () => getProductById(id),
    enabled: !!id
  })
}

export function useCreateProduct() {
  return useMutation({
    mutationFn: (dto: CreateProductDto) => createProduct(dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [PRODUCTS_QUERY_KEY] })
    }
  })
}

export function useUpdateProduct() {
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: UpdateProductDto }) =>
      updateProduct(id, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [PRODUCTS_QUERY_KEY] })
    }
  })
}

export function useDeleteProduct() {
  return useMutation({
    mutationFn: (id: string) => deleteProduct(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [PRODUCTS_QUERY_KEY] })
    }
  })
}
```

---

### 4.1 Componente de Formulário (`src/features/[feature-name]/components/[ComponentName]Form/index.tsx`)
Utiliza `react-hook-form` integrado ao `zod` via `zodResolver` e componentes base da biblioteca `@terraviva/ui`. Para campos de data, utilize SEMPRE o componente `DatePicker` (importado como default de `@terraviva/ui/date-picker`). A renderização de criação ou edição é definida dinamicamente a partir da presença ou não de um objeto para edição (utilizando uma constante como `editMode`). Notificações de sucesso/erro usam a biblioteca `@terraviva/ui/sonner`.
```typescript
'use client'

import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { productSchema, ProductFormValues } from '@/features/[feature-name]/utils/[feature-name].schema'
import { toast } from '@terraviva/ui/sonner'

import { Button } from '@terraviva/ui/button'
import DatePicker from '@terraviva/ui/date-picker'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage
} from '@terraviva/ui/form'
import { Input } from '@terraviva/ui/input'

import { useCreateProduct, useUpdateProduct } from '../../hooks/useProducts'
import { Product } from '../../types/product.types'

interface ProductFormProps {
  product?: Product | null
  onSuccess?: () => void
  onCancel?: () => void
}

export function ProductForm({ product, onSuccess, onCancel }: ProductFormProps) {
  const editMode = !!product
  const createMutation = useCreateProduct()
  const updateMutation = useUpdateProduct()

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      code: '',
      description: '',
      price: 0,
      releaseDate: undefined
    }
  })

  const { reset, handleSubmit, control } = form

  useEffect(() => {
    if (product) {
      reset({
        code: product.code,
        description: product.description,
        price: product.price,
        releaseDate: product.releaseDate ? new Date(product.releaseDate) : undefined
      })
    } else {
      reset({
        code: '',
        description: '',
        price: 0,
        releaseDate: undefined
      })
    }
  }, [product, reset])

  async function onSubmit(values: ProductFormValues) {
    const payload = {
      ...values,
      releaseDate: values.releaseDate ? values.releaseDate.toISOString() : null
    }

    const action = editMode
      ? updateMutation.mutateAsync({ id: product!.id, dto: payload })
      : createMutation.mutateAsync(payload)

    try {
      await action
      toast.success(editMode ? 'Produto atualizado com sucesso!' : 'Produto criado com sucesso!')
      onSuccess?.()
    } catch (error: any) {
      const message = error?.response?.data?.message || error.message || 'Erro ao salvar produto'
      toast.error(message)
    }
  }

  const isPending = createMutation.isPending || updateMutation.isPending

  return (
    <Form {...form}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={control}
          name="code"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Código *</FormLabel>
              <FormControl>
                <Input placeholder="PROD-001" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Descrição *</FormLabel>
              <FormControl>
                <Input placeholder="Adubo Orgânico" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={control}
          name="price"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Preço *</FormLabel>
              <FormControl>
                <Input type="number" step="0.01" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={control}
          name="releaseDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Data de Lançamento</FormLabel>
              <FormControl>
                <DatePicker
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Selecione uma data"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end gap-3 pt-4">
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? 'Salvando...' : 'Salvar'}
          </Button>
        </div>
      </form>
    </Form>
  )
}
```

### 4.2 Schemas de Validação (`src/features/[feature-name]/utils/[feature-name].schema.ts`)

```typescript
import { z } from 'zod'

// Use o date-fns para validar a data
//Sempre validar conforme o DTO do controller do backend, para manter as validações e regras consistentes;
import { isAfter, startOfDay, endOfDay } from 'date-fns'

export const productSchema = z.object({
  code: z.string().min(1, 'Código é obrigatório'),
  description: z.string().min(1, 'Descrição é obrigatória'),
  price: z.coerce.number().positive('Preço deve ser maior que zero'),
  releaseDate: z.string().optional()
}).refine((data) => {
  if (data.releaseDate && !isAfter(endOfDay(new Date(data.releaseDate)), startOfDay(new Date(data.releaseDate)))) {
    return {
      message: 'Data de lançamento é inválida',
      path: ['releaseDate']
    }
  }
  return true
})

export type ProductFormValues = z.infer<typeof productSchema>
```

### 5. Componente de Tabela (`src/features/[feature-name]/components/[ComponentName]Table/index.tsx`)
Apresenta listagens tabulares limpas com `@terraviva/ui/table`, loading state via `Skeleton`, empty state corporativo e `Badge` utilizando estritamente as `variant` oficiais (`default`, `destructive`, `outline`, `secondary`).
```typescript
'use client'

import { Badge } from '@terraviva/ui/badge'
import { Button } from '@terraviva/ui/button'
import { Icon } from '@terraviva/ui/icon'
import { Skeleton } from '@terraviva/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@terraviva/ui/table'
import { format } from 'date-fns'

import { Product, ProductStatus } from '../../types/product.types'

interface ProdutosTableProps {
  products: Product[]
  isLoading?: boolean
  onEdit: (product: Product) => void
  onDelete?: (id: string) => void
}

export function ProdutosTable({
  products,
  isLoading = false,
  onEdit,
  onDelete
}: ProdutosTableProps) {
  if (isLoading) {
    return (
      <div className="space-y-2 border rounded-md p-4 bg-card">
        {Array.from({ length: 5 }).map((_, idx) => (
          <Skeleton key={idx} className="h-12 w-full rounded-sm" />
        ))}
      </div>
    )
  }

  if (!products.length) {
    return (
      <div className="flex flex-col items-center justify-center p-12 border rounded-lg bg-card text-center">
        <div className="p-3 bg-muted rounded-full mb-3">
          <Icon icon="folder-open" className="w-6 h-6 text-muted-foreground" />
        </div>
        <h3 className="text-base font-semibold text-foreground">
          Nenhum produto encontrado
        </h3>
        <p className="text-sm text-muted-foreground mt-1 max-w-sm">
          Não há itens correspondentes aos filtros selecionados.
        </p>
      </div>
    )
  }

  return (
    <div className="border rounded-md overflow-hidden bg-card">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/40">
            <TableHead className="font-semibold">Código</TableHead>
            <TableHead className="font-semibold">Descrição</TableHead>
            <TableHead className="font-semibold">Preço</TableHead>
            <TableHead className="font-semibold">Situação</TableHead>
            <TableHead className="font-semibold">Criado em</TableHead>
            <TableHead className="text-right font-semibold">Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {products.map(product => (
            <TableRow key={product.id} className="hover:bg-muted/30">
              <TableCell className="font-medium text-foreground">
                {product.code}
              </TableCell>
              <TableCell>{product.description}</TableCell>
              <TableCell>
                {new Intl.NumberFormat('pt-BR', {
                  style: 'currency',
                  currency: 'BRL'
                }).format(product.price)}
              </TableCell>
              <TableCell>
                <Badge
                  variant={
                    product.status === ProductStatus.ACTIVE
                      ? 'default'
                      : 'secondary'
                  }
                >
                  {product.status === ProductStatus.ACTIVE ? 'Ativo' : 'Inativo'}
                </Badge>
              </TableCell>
              <TableCell className="text-muted-foreground text-xs">
                {format(new Date(product.created_at), 'dd/MM/yyyy')}
              </TableCell>
              <TableCell className="text-right">
                <div className="flex items-center justify-end gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon="pen-to-square"
                    onClick={() => onEdit(product)}
                  >
                    Editar
                  </Button>
                  {onDelete && (
                    <Button
                      variant="destructive"
                      size="sm"
                      leftIcon="trash-can"
                      onClick={() => onDelete(product.id)}
                    >
                      Excluir
                    </Button>
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
```

---

### 6. Componente de Rota Server-Side (`src/app/(application)/produtos/page.tsx`)
Define metadados simples e exporta o Client Component principal.
```typescript
import type { Metadata } from 'next'
import ProdutosClient from './ProdutosClient'

export default async function ProdutosPage() {
  return <ProdutosClient />
}

export const metadata: Metadata = {
  title: 'SGVR | Produtos'
}
```

Exemplo de página de rotas com parâmetro `[id]`:
> **Nota sobre `apiServer`:** O cliente `apiServer` é utilizado no Server Component especificamente em projetos com autenticação via `better-auth`, permitindo repassar cookies e headers de sessão do lado do servidor para a API. Em rotas que delegam a busca reativa para o lado do cliente, passe apenas o `id` para o Client Component dentro de `<Suspense>` e utilize os hooks do React Query.

```typescript
import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Button } from '@terraviva/ui/button'
import { apiServer } from '@/infrastructure/services/apiServer'
import { getFazendaById } from '@/features/fazendas/api/fazendas.api'
import { Fazenda } from '@/features/fazendas/types/fazenda.types'
import FazendaClient from './FazendaClient'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function FazendaDetailPage({ params }: PageProps) {
  const { id } = await params

  let fazenda: Fazenda | null = null

  try {
    // apiServer repassa a sessão em projetos com better-auth no Server Component
    const { data } = await getFazendaById(id, apiServer)
    fazenda = data
  } catch (error) {
    console.error('Error fetching fazenda:', error)
  }

  if (!fazenda) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="flex flex-col items-center justify-center min-h-[400px] text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            Fazenda não encontrada
          </h1>
          <p className="text-gray-600 mb-6">
            A fazenda com ID {id} não existe ou você não tem permissão para visualizá-la.
          </p>
          <Link href="/fazendas">
            <Button leftIcon="arrow-left">Voltar para fazendas</Button>
          </Link>
        </div>
      </div>
    )
  }

  return (
    <Suspense>
      <FazendaClient initialFazenda={fazenda} />
    </Suspense>
  )
}

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'SGVR | Detalhes da Fazenda'
  }
}
```

---

### 7. Componente de Rota Client-Side (`src/app/(application)/produtos/ProdutosClient.tsx`)
Utiliza `'use client'` para gerenciar estados de interface, paginação e filtros.
> **Regra de Filtros e Search Params:**
> - `search`, `page` e `perPage` são mantidos como estado local com `useState` (utilizando `useDebounce` na busca textual).
> - **Todos os demais filtros de negócio** (ex: `status`, `categoria`, `filialId`) devem utilizar **`nuqs`** (`useQueryState`), sincronizando os parâmetros na URL para manter links compartilháveis e navegáveis.

```typescript
'use client'

import { useState } from 'react'
import { parseAsString, useQueryState } from 'nuqs'
import { useDebounce } from 'use-debounce'

import { Button } from '@terraviva/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@terraviva/ui/dialog'
import {
  DestructiveConfirmationModal,
  useModal
} from '@terraviva/ui/dynamic-modal'
import { Icon } from '@terraviva/ui/icon'
import { Input } from '@terraviva/ui/input'
import { PaginationAndPerPage } from '@terraviva/ui/pagination-and-per-page'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@terraviva/ui/select'
import { toast } from '@terraviva/ui/sonner'

import { ProductForm } from '@/features/produtos/components/ProductForm'
import { ProdutosTable } from '@/features/produtos/components/ProdutosTable'
import { useDeleteProduct, useProducts } from '@/features/produtos/hooks/useProducts'
import { Product } from '@/features/produtos/types/product.types'
import { PageHeader } from '@/shared/components/layouts/PageHeader'

export default function ProdutosClient() {
  // 1. search, page e perPage mantidos com useState local
  const [search, setSearch] = useState('')
  const [debouncedSearch] = useDebounce(search, 400)
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)

  // 2. Demais filtros de negócio SEMPRE gerenciados via nuqs (sincronizados na URL)
  const [status, setStatus] = useQueryState(
    'status',
    parseAsString.withDefault('all')
  )

  // 3. Dialog tradicional para formulário de criação/edição
  const [modalOpen, setModalOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)

  // 4. useModal e DestructiveConfirmationModal para confirmação de exclusão
  const deleteModal = useModal()
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const deleteMutation = useDeleteProduct()

  const { data, isLoading } = useProducts({
    search: debouncedSearch || undefined,
    status: status !== 'all' ? Number(status) : undefined,
    page,
    perPage
  })

  function handleEdit(product: Product) {
    setEditingProduct(product)
    setModalOpen(true)
  }

  function handleCloseModal() {
    setModalOpen(false)
    setEditingProduct(null)
  }

  function handleDeleteClick(id: string) {
    setDeletingId(id)
    deleteModal.openModal()
  }

  async function handleConfirmDelete() {
    if (!deletingId) return
    try {
      await deleteMutation.mutateAsync(deletingId)
      toast.success('Produto excluído com sucesso!')
      deleteModal.closeModal()
      setDeletingId(null)
    } catch (error: any) {
      const message = error?.response?.data?.message || error.message || 'Erro ao excluir produto'
      toast.error(message)
    }
  }

  function handleStatusChange(value: string) {
    setStatus(value)
    setPage(1) // Ao alterar filtros de negócio, reseta a página local para 1
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Produtos"
        description="Gerencie os produtos no catálogo do SGVR"
        staticTitles={{ produtos: 'Produtos' }}
      >
        <Button onClick={() => setModalOpen(true)} leftIcon="plus">
          Novo Produto
        </Button>
      </PageHeader>

      <div className="space-y-4">
        {/* Barra de Filtros: busca rápida (useState) + filtros de negócio (nuqs) */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1 max-w-sm">
            <Icon
              icon="search"
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground"
            />
            <Input
              placeholder="Buscar por código ou descrição..."
              value={search}
              onChange={e => {
                setSearch(e.target.value)
                setPage(1)
              }}
              className="pl-9"
            />
          </div>

          <div className="w-full sm:w-48">
            <Select value={status} onValueChange={handleStatusChange}>
              <SelectTrigger>
                <SelectValue placeholder="Situação" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as situações</SelectItem>
                <SelectItem value="1">Ativo</SelectItem>
                <SelectItem value="0">Inativo</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Tabela de listagem com ações de editar e excluir */}
        <ProdutosTable
          products={data?.data ?? []}
          isLoading={isLoading}
          onEdit={handleEdit}
          onDelete={handleDeleteClick}
        />

        {/* Paginação */}
        {data && (
          <PaginationAndPerPage
            page={page}
            totalPages={data.meta.lastPage}
            perPage={perPage}
            onPageChange={setPage}
            onPerPageChange={p => {
              setPerPage(p)
              setPage(1)
            }}
            isDisabled={isLoading}
          />
        )}
      </div>

      {/* 1. Dialog tradicional: Formulário de criação/edição */}
      <Dialog open={modalOpen} onOpenChange={handleCloseModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingProduct ? 'Editar Produto' : 'Novo Produto'}
            </DialogTitle>
          </DialogHeader>
          <ProductForm
            product={editingProduct}
            onSuccess={handleCloseModal}
            onCancel={handleCloseModal}
          />
        </DialogContent>
      </Dialog>

      {/* 2. DestructiveConfirmationModal + useModal: Confirmação de exclusão */}
      <DestructiveConfirmationModal
        open={deleteModal.open}
        onOpenChange={deleteModal.onOpenChange}
        title="Excluir Produto"
        description="Tem certeza que deseja excluir este produto? Esta ação não pode ser desfeita."
        confirmTitle="Excluir"
        isLoading={deleteMutation.isPending}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
```

