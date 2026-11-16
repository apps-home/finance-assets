---
name: design-pattern-backend
description: Provides guidelines and best practices for implementing clean architecture and design patterns in backend development. This skill should be used when the user is looking for guidance on structuring their backend codebase, following architectural principles, or implementing design patterns effectively.
---

# Diretrizes de Arquitetura de Módulos (Clean Architecture)

Este documento descreve o padrão de arquitetura utilizado nos módulos do projeto. Siga este padrão rigorosamente ao criar novos módulos. Faça o código com bons espaçamentos e não tudo colado (apenas os códigos que fazem sentido pular linhas).
```typescript
  //Errado:
  async execute(id: string): Promise<Response> {
    const area = await this.productionAreaRepository.findById(id)
    if (!area) return left(new ProductionAreaNotFoundError())
    return right(area)
  }

  //Correto:
   async execute(id: string): Promise<Response> {
    const area = await this.productionAreaRepository.findById(id)

    if (!area) return left(new ProductionAreaNotFoundError())

    return right(area)
  }

  //correto, em repositórios de dominio nunca pular linha.
  export abstract class CoberturaRepository {
    abstract list(
      query: ICoberturaSearchParams
    ): Promise<IPaginationProps<Cobertura>>
    abstract create(cobertura: Cobertura): Promise<void>
    abstract update(cobertura: Cobertura): Promise<void>
    abstract findById(id: string): Promise<Cobertura | null>
    abstract delete(id: string): Promise<void>
  }

  //correto
  @Get('/')
  async list(@Query() query: GarantiaSearchParams) {
    try {
      const result = await this.listUseCase.execute(query)

      if (result.isLeft()) throw result.value

      return result.value
    } catch (error: any) {
      switch (error.constructor) {
        case GarantiaNotFoundError:
          return clientError(error)
        default:
          return applicationError(error)
      }
    }
  }

  //errado
    constructor(
    private createUseCase: CreateCoberturaUseCase,
    private listUseCase: ListCoberturaUseCase,
    private findByIdUseCase: FindByIdCoberturaUseCase,
    private updateUseCase: UpdateCoberturaUseCase,
    private deleteUseCase: DeleteCoberturaUseCase
  ) {}

  //correto
  constructor(
    private createCoberturaUseCase: CreateCoberturaUseCase,
    private listCoberturaUseCase: ListCoberturaUseCase,
    private findByIdCoberturaUseCase: FindByIdCoberturaUseCase,
    private updateCoberturaUseCase: UpdateCoberturaUseCase,
    private deleteCoberturaUseCase: DeleteCoberturaUseCase
  ) {}
```

## Stack e padrões do projeto (seguir rigorosamente)

- **ORM & Banco:** Prisma com banco SQL Server (schemas em `@terraviva/db-tvapps/dp` ou pacotes corporativos correspondentes).
- **Nomenclatura no Banco (Prisma):** 
  - Nomes de tabelas e modelos no Prisma devem usar **snake_case em português no plural** (ex: `admissoes`, `dependentes`, `itens_checklist`, `produtos_tvm`).
  - Colunas de negócio usam **snake_case em português** (ex: `filial_id`, `situacao`, `data_prevista_admissao`, `descricao`).
- **Nomenclatura na Aplicação (NestJS):** 
  - Todo o código de aplicação (classes, entidades, use cases, types, DTOs, variáveis) é estritamente em **Inglês camelCase** (`Product`, `Admission`, `jobPosition`, `description`, `isActive`).
  - A tradução entre os modelos do Prisma em português e as entidades de domínio em inglês é feita exclusivamente pelos **Mappers** (`Prisma[Name]Mapper`).
- **PK padrão:** `id String @id @default(dbgenerated("newid()")) @db.UniqueIdentifier`
- **FK:** `String @db.UniqueIdentifier`, sempre com relação nomeada explicitamente (`@relation("nome_da_relacao", ...)`) e `onUpdate: NoAction`.
- **Auditoria padrão:** `id`, `created_at` e `updated_at` com `@default(dbgenerated("sysdatetimeoffset()")) @db.DateTimeOffset`.
- **Soft delete:** `deleted_at DateTime? @db.DateTimeOffset`. Nunca fazer DELETE físico — todas as queries de listagem devem filtrar `deleted_at: null` por padrão.
- **Enums no Banco:** Não existem enums nativos no schema SQL Server do projeto — status/tipo são `Int` no banco mapeados para `enum` TypeScript no domínio.
- **Isolamento de Erros:** Os erros pertencem à sua respectiva entidade de domínio. Nunca coloque um erro da entidade "Product" dentro da pasta de erros da entidade "Client".

## 🏢 Estrutura de Diretórios de um Módulo

Cada módulo é encapsulado e dividido em camadas de **Domínio (Domain)** e **Infraestrutura (Infra)**:

```text
[module-name]/
├── [name].module.ts                 # Módulo do NestJS (Configuração de DI e Controladores)
│
├── domain/                          # Camada de Domínio (Regras de negócio puras)
│   ├── [name].dto.ts                # DTOs de Criação, Atualização, etc.
│   ├── [name].entity.ts             # Entidade do Domínio (Regras de negócio e atributos)
│   ├── [name].mapper.ts             # Mapper de DTO (Infra) para Entidade (Domínio)
│   ├── [name].repository.ts         # Classe Abstrata do Repositório (Contrato do Domínio)
│   │
│   └── use-cases/                   # Casos de Uso (Orquestradores de regras)
│       ├── [UseCaseName].useCase.ts # Implementação do caso de uso
│       └── errors/                  # Erros do domínio
│           ├── [Entity]Errors.error.ts # Todos os erros estarão nesse arquivo (cada erro é uma classe)
│           └── index.ts             # Exportação unificada de erros do domínio
│
└── infra/                           # Camada de Infraestrutura (Framework & Banco)
    ├── controllers/                 # Controladores HTTP (NestJS)
    │   └── [name].controller.ts
    ├── dtos/                        # DTOs de Entrada e Filtros de Busca
    │   └── [name].dto.ts
    ├── prisma.[name].mapper.ts      # Mapper entre Entidade (Domínio) e Modelos do Prisma (DB)
    └── prisma.[name].repository.ts  # Implementação do Repositório usando Prisma
```

---

## 🛠️ Regras e Padrões por Arquivo

### 1. NestJS Module (`[name].module.ts`)
Define as dependências do módulo. O repositório concreto é injetado usando a classe abstrata de repositório do domínio como token.
```typescript
import { Module } from '@nestjs/common'
import { ProductRepository } from './domain/product.repository'
import { CreateProductUseCase } from './domain/use-cases/CreateProduct.useCase'
import { ProductController } from './infra/controllers/product.controller'
import { PrismaProductRepository } from './infra/prisma.product.repository'

@Module({
  controllers: [ProductController],
  providers: [
    {
      provide: ProductRepository,
      useClass: PrismaProductRepository
    },
    CreateProductUseCase
  ]
})
export class ProductModule {}
```

---

### 2. Entidade do Domínio (`domain/[name].entity.ts`)
*   **Props Interface**: Define a estrutura dos atributos.
*   **Encapsulamento**: Atributo `_props` privado. Getters específicos para controle de mutabilidade.
*   **Fábrica Estática**: Método `create` estático que gera IDs automáticos (ex: `crypto.randomUUID()`) e datas de criação/atualização se não fornecidos.
*   **Regras de Negócio**: Métodos que alteram o estado da entidade de forma controlada (ex: `reactivate()`).
*   **Regras de Negócio**: Quando a entidade tiver um campo que mostra um tipo, usar ENUM para validar e garantir que o código fique mais limpo.
*   **Atualização Parcial**: Expor um método update() que recebe um objeto parcial e aplica somente os campos definidos (!== undefined), atualizando updated_at internamente. Isso evita que o Use Case precise conhecer os campos da entidade e ficar repetindo ifs de atribuição. Além de evitar o uso de vários setters na camada de entidade.

```typescript
export enum ProductType { 
  OTHER = 0,
  SEEDS = 1,
  SEEDLINGS = 2
}

export interface ProductProps {
  id: string
  description: string
  unit: string
  /** 0=Other, 1=Seeds, 2=Seedlings */
  type: ProductType
  isActive: boolean
  created_at: Date
  updated_at: Date
  deleted_at?: Date | null
}

export class Product implements ProductProps {
  private _props: ProductProps

  constructor(props: ProductProps) {
    this._props = props
  }

  static create(props: Optional<ProductProps, 'id' | 'created_at' | 'updated_at'>) {
    return new Product({
      id: props.id || crypto.randomUUID(),
      description: props.description,
      unit: props.unit,
      type: props.type,
      isActive: props.isActive ?? true,
      created_at: props.created_at || new Date(),
      updated_at: props.updated_at || new Date(),
      deleted_at: props.deleted_at || null
    })
  }

  get props() { 
    return this._props 
  }

  get id() { 
    return this._props.id 
  }

  get description() { 
    return this._props.description 
  }

  get unit() { 
    return this._props.unit 
  }

  get type() { 
    return this._props.type 
  }

  get isActive() { 
    return this._props.isActive 
  }

  get created_at() {
    return this._props.created_at
  }

  get updated_at() {
    return this._props.updated_at
  }

  get deleted_at() {
    return this._props.deleted_at
  }
  
  // Atualização parcial controlada pela própria entidade. Se for pra alterar o estado da entidade, utilize um método específico como o activate() ou deactivate() abaixo.
  update(data: Partial<Pick<ProductProps, 'description' | 'unit' | 'type'>>) {
    if (data.description !== undefined) this._props.description = data.description
    if (data.unit !== undefined) this._props.unit = data.unit
    if (data.type !== undefined) this._props.type = data.type
    this._props.updated_at = new Date()
  }
  // Observação: update() sempre lista explicitamente os campos editáveis via Pick, nunca o Optional<ProductProps, ...> inteiro — isso evita que id, created_at ou deleted_at sejam sobrescritos por engano.

  // Exemplo regra de negócio rica
  activate() {
    if (this._props.isActive) throw new Error('Produto já está ativo.')
    this._props.isActive = true
    this._props.updated_at = new Date()
  }

  deactivate() {
    if (!this._props.isActive) throw new Error('Produto já está inativo.')
    this._props.isActive = false
    this._props.updated_at = new Date()
  }
}
```

---

### 2.1 DTOs de Criação e Atualização (`domain/[name].dto.ts`)
*   `ICreate<Nome>`: Define as propriedades necessárias para criar uma nova entidade (em inglês).
*   `IUpdate<Nome>`: Define as propriedades necessárias para atualizar uma entidade existente (em inglês).

```typescript
export interface ICreateProduct {
  description: string
  unit: string
  type: ProductType
  isActive?: boolean
}

export interface IUpdateProduct extends Partial<ICreateProduct> {
  id: string
}

export interface IProductSearchParams extends SearchQueryParams {
  description?: string
  status?: boolean
}
```

### 2.2 Mappers para Entity (`domain/[name].mapper.ts`)
*   `[name].mapper.ts`: Responsável por converter o DTO de criação para uma nova Entidade de Domínio.

```typescript
import { Product } from './product.entity'
import { ICreateProduct } from './product.dto'

export class ProductMapper {
  static toEntity(dto: ICreateProduct): Product {
    return Product.create({
      description: dto.description,
      unit: dto.unit,
      type: dto.type,
      isActive: dto.isActive ?? true
    })
  }
}
```

### 3. Repositório Abstrato (`domain/[name].repository.ts`)
*   Define a interface que a infraestrutura deve implementar.
*   Usa uma `abstract class` em vez de `interface` para servir de token de injeção de dependência no NestJS.
```typescript
import { IProductSearchParams } from './product.dto'
import { Product } from './product.entity'

export abstract class ProductRepository {
  abstract list(query: IProductSearchParams): Promise<IPaginationProps<Product>>
  abstract create(product: Product): Promise<void>
  abstract update(product: Product): Promise<void>
  abstract findById(id: string): Promise<Product | null>
  abstract delete(id: string): Promise<void>
}
```

---

### 4. Casos de Uso (`domain/use-cases/[UseCase].useCase.ts`)
*   **Padrão Either**: Retorna `Either<Error, SuccessType>` do `@core/domain/logic/Either`.
    *   Erros do domínio são retornados via `left(error)`.
    *   Sucesso é retornado via `right(value)`, OBS: o use case de listagem nunca retorna `Entity` para o controller, e sim, `EntityProps`.
*   **Eventos**: Usa `EventEmitter2` para emitir eventos (se houver necessidade) de integração no final de operações críticas.
```typescript
import { Either, left, right } from '@core/domain/logic/Either'
import { ProductNotFoundError } from './errors'
import { ProductRepository } from '../product.repository'

type Response = Either<ProductNotFoundError, void>

@Injectable()
export class UpdateProductUseCase {
  constructor(private productRepository: ProductRepository) {}

  async execute(id: string, data: UpdateProductDto): Promise<Response> {
    const product = await this.productRepository.findById(id)
    if (!product) return left(new ProductNotFoundError())

    product.update(data) // delega a mutação para a entidade, sem ifs no use case
    await this.productRepository.update(product)

    return right(undefined)
  }
  //Regra: o Use Case de update nunca faz atribuição direta de campo a campo (product.description = data.description). Ele sempre delega para entity.update(data), mantendo a responsabilidade de "o que é editável e como" dentro do domínio.
}

@Injectable()
export class DeleteProductUseCase {
  constructor(
    private productRepository: ProductRepository, //SEMPRE UTILIZAR O NOME DO CONTEXTO DA ENTIDADE, E NÃO UM GENÉRICO. EX: productRepository(SIM), repository(NÃO).
    private eventEmitter: EventEmitter2
  ) {}

  async execute(id: string, userId: string): Promise<Response> {
    const product = await this.productRepository.findById(id) //SEMPRE UTILIZAR O NOME DO CONTEXTO DA ENTIDADE, E NÃO UM GENÉRICO. EX: product(SIM), entity(NÃO).
    if (!product) return left(new ProductNotFoundError())

    await this.productRepository.delete(id)
    this.eventEmitter.emit('product.deleted', { product, userId })

    return right(undefined)
  }
}

//Método List/Find sempre retornar a props da entidade na paginação, assim evita problemas com mapping.
type ListProductResponse = Either<never, IPaginationProps<ProductProps>>

@Injectable()
export class ListProductUseCase {
  constructor(private productRepository: ProductRepository) {}

  async execute(query: IProductSearchParams): Promise<ListProductResponse> {
    const result = await this.productRepository.list(query)

    //sempre retornar nesse modelo o método list() com paginação
    return right({
      data: result.data.map(item => item.props), // Garante o retorno de ProductProps
      meta: result.meta
    })
  }
}

//CREATE USE CASE
type CreateProductResponse = Either<ProductPayloadError, void>

@Injectable()
export class CreateProductUseCase {
  constructor(
    private productRepository: ProductRepository
  ) {}

  //usar a interface ICreateProduct para tipar o dado de entrada
  async execute(data: ICreateProduct): Promise<CreateProductResponse> {
    const product = ProductMapper.toEntity(data)

    await this.productRepository.create(product)

    return right(undefined)
  }
}
```

---

### 5. Erros do Domínio (`domain/use-cases/errors/[context]Errors.error.ts`)
Herdam da classe `Error` e definem mensagens padronizadas.
```typescript
//COLOQUE OS ERROS NUM ÚNICO ARQUIVO (EXEMPLO: ProductErrors.error.ts)
export class ProductNotFoundError extends Error {
  constructor() {
    super('Produto não encontrado')
    this.name = ProductNotFoundError.name
  }
}

//SEMPRE TER ESSE ERRO PARA VALIDAR DENTRO DA ENTIDADE (OU NO USE-CASE) COM MÉTODOS DE VALIDAÇÃO PARA OS CAMPOS QUE PRECISAM DE VALIDAÇÃO.
export class ProductPayloadError extends Error {
  constructor(message: string) {
    super(message)
    this.name = ProductPayloadError.name
  }
}
```

(Ex: `domain/use-cases/errors/index.ts`)
```typescript

export * from './ProductErrors.error'

```

---

### 6. Controladores HTTP (`infra/controllers/[name].controller.ts`)
*   Injetam os Casos de Uso.
*   No caso de métodos de listagem/busca, SEMPRE usar `@Query` para recebimento de parâmetros, dessa forma os validadores do DTO podem ser usados (como @IsNumber, @IsString, etc), que ficam em `infra/dtos/[name].dto.ts`.
*   Para o `@Body` também utilizar os validadores padrão do NestJS (como @IsNotEmpty, @IsString, etc), que ficam em `infra/dtos/[name].dto.ts`.
*   Consomem os Casos de Uso e tratam as falhas checando `result.isLeft()`.
*   Tratam erros específicos utilizando um bloco `switch (error.constructor)` retornando `clientError(error)` para erros de domínio ou `applicationError(error)` para falhas desconhecidas.

```typescript
import { Body, Controller, Delete, Param, Req } from '@nestjs/common'
import { Request } from 'express'
import { clientError, applicationError } from '@infra/http/httpResponses'
import { DeleteProductUseCase } from '../../domain/use-cases/DeleteProduct.useCase'
import { ProductNotFoundError } from '../../domain/use-cases/errors'
import { ListProductUseCase } from '../../domain/use-cases/ListProduct.useCase'
import { ProductSearchParams } from '../dtos/product.dto'

@Controller('/products')
export class ProductController {
  constructor(
    private deleteProductUseCase: DeleteProductUseCase,
    private listProductUseCase: ListProductUseCase
  ) {}

  @Get('/')
  async list(@Query() query: ProductSearchParams) {
    try {
      const result = await this.listProductUseCase.execute(query)

      if (result.isLeft()) throw result.value

      return result.value
    } catch (error: any) {
      return applicationError(error)
    }
  }

  @Delete('/:id')
  async delete(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, //GARANTE QUE O PARÂMETRO RECEBIDO SERÁ UMA STRING COM O UUIDV4, E CASO NÃO SEJA, LANÇARÁ UM ERRO.
    @Req() req: Request
  ) {
    try {
      const userId = req.user?.oid
      if (!userId) throw new Error('User ID not found')

      const result = await this.deleteProductUseCase.execute(id, userId)
      if (result.isLeft()) throw result.value

      return { message: 'Produto deletado com sucesso!' }
    } catch (error: any) {
      switch (error.constructor) {
        case ProductNotFoundError:
          return clientError(error)
        default:
          return applicationError(error)
      }
    }
  }

  // Para upload de arquivos, sempre usar o defParamCharset para garantir que o encoding do campo de texto do form seja utf-8
  @Post('/:id/attachment')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: 15 * 1024 * 1024
      },
      defParamCharset: 'utf8'
    })
  )
  async uploadAttachment(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @UploadedFile() file: Express.Multer.File
  ) {
    // Processamento do upload via Use Case
    return { message: 'Arquivo anexado com sucesso!' }
  }
}
```

---

### 7. DTOs (`infra/dtos/[name].dto.ts`)
Usam `@Expose()` do `class-transformer` e decorators de validação do `class-validator` (em inglês).
```typescript
import { Expose } from 'class-transformer'
import { IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator'
import { ProductType } from '../../domain/product.entity'
import { ICreateProduct, IProductSearchParams, IUpdateProduct } from '../../domain/product.dto'

export class CreateProductDto implements ICreateProduct {
  @Expose()
  @IsString({ message: 'A descrição deve ser válida' })
  description: string

  @Expose()
  @IsString({ message: 'A unidade deve ser válida' })
  unit: string

  @Expose()
  @IsEnum(ProductType, { message: 'Tipo de produto inválido' })
  type: ProductType

  @Expose()
  @IsOptional()
  @IsBoolean({ message: 'O campo ativo deve ser booleano' })
  isActive?: boolean
}

export class UpdateProductDto implements IUpdateProduct {
  id: string

  @Expose()
  @IsOptional()
  @IsString({ message: 'A descrição deve ser válida' })
  description?: string

  @Expose()
  @IsOptional()
  @IsString({ message: 'A unidade deve ser válida' })
  unit?: string

  @Expose()
  @IsOptional()
  @IsEnum(ProductType, { message: 'Tipo de produto inválido' })
  type?: ProductType
}

export class ProductSearchParams implements IProductSearchParams { 
  @Expose()
  @IsOptional()
  @IsString({ message: 'A descrição deve ser válida' })
  description?: string

  @Expose()
  @IsOptional()
  @IsBoolean({ message: 'O status deve ser booleano' })
  status?: boolean
}
```

---

### 8. Prisma Mapper (`infra/prisma.[name].mapper.ts`)
Conversão pura bidirecional entre o Modelo gerado pelo Prisma (em português) e a Entidade de Domínio (em inglês).
```typescript
import { Product, ProductType } from '../domain/product.entity'
import { Prisma } from '@terraviva/db-tvapps/dp' // ou pacote Prisma correspondente ao schema do módulo

type ProductRaw = Prisma.produtos_tvmGetPayload<{}>

export class PrismaProductMapper {
  // Converte a Entidade de Domínio (em inglês) para o formato do banco Prisma (em português)
  static toPrisma(entity: Product): Prisma.produtos_tvmCreateInput {
    return {
      id: entity.id,
      descricao: entity.description,
      unidade: entity.unit,
      tipo: entity.type,
      ativo: entity.isActive,
      created_at: entity.created_at,
      updated_at: entity.updated_at,
      deleted_at: entity.deleted_at ?? undefined
    }
  }

  // Converte o retorno bruto do Prisma (em português) para a Entidade de Domínio (em inglês)
  static toEntity(raw: ProductRaw): Product {
    return Product.create({
      id: raw.id,
      description: raw.descricao,
      unit: raw.unidade,
      type: raw.tipo as ProductType,
      isActive: raw.ativo,
      created_at: raw.created_at,
      updated_at: raw.updated_at,
      deleted_at: raw.deleted_at
    })
  }
}
```

---

### 9. Repositório Concreto com Prisma (`infra/prisma.[name].repository.ts`)
*   Implementa o Repositório Abstrato do Domínio.
*   Injeta o client do banco (ex: `'DpClient'` ou token configurado no módulo do banco).
*   Utiliza `prisma-pagination` (`createPaginator`) para paginação nativa.
*   Converte resultados do Prisma para as Entidades do Domínio usando o Mapper local.
```typescript
import { Inject, Injectable } from '@nestjs/common'
import { type DpClient, Prisma } from '@terraviva/db-tvapps/dp'
import { createPaginator } from 'prisma-pagination'
import { ProductRepository } from '../domain/product.repository'
import { IProductSearchParams } from '../domain/product.dto'
import { Product } from '../domain/product.entity'
import { PrismaProductMapper } from './prisma.product.mapper'

@Injectable()
export class PrismaProductRepository implements ProductRepository {
  // SEMPRE verificar no respectivo módulo de banco qual é o token do client injetado (ex: 'DpClient')
  constructor(@Inject('DpClient') private prisma: DpClient) {}

  async findById(id: string): Promise<Product | null> {
    const product = await this.prisma.produtos_tvm.findUnique({
      where: { id, deleted_at: null }
    })
    return product ? PrismaProductMapper.toEntity(product) : null
  }

  async list(
    query: IProductSearchParams
  ): Promise<IPaginationProps<Product>> {
    const { search, page, perPage, orderBy, sortBy } = query

    const paginate = createPaginator({
      page: Number(page) || 1,
      perPage: Number(perPage) || 10
    })

    const result = await paginate<
      Prisma.produtos_tvmGetPayload<{}>,
      Prisma.produtos_tvmFindManyArgs
    >(this.prisma.produtos_tvm, {
      where: {
        deleted_at: null,
        ...(search && {
          OR: [
            { descricao: { contains: search } }
          ]
        })
      },
      orderBy: parseOrderBy(sortBy || 'created_at', orderBy || 'asc') //caso não tenha o parseOrderBy, usar o valor padrão para o orderBy
      // orderBy: { [sortBy || 'created_at']: orderBy || 'asc' }

    })

    return {
      data: result.data.map(PrismaProductMapper.toEntity),
      meta: result.meta
    }
  }

  async create(product: Product): Promise<void> {
    const data = PrismaProductMapper.toPrisma(product)
    await this.prisma.produtos_tvm.create({ data })
  }

  async update(product: Product): Promise<void> {
    const data = PrismaProductMapper.toPrisma(product)
    await this.prisma.produtos_tvm.update({
      where: { id: product.id },
      data
    })
  }

  async delete(id: string): Promise<void> {
    await this.prisma.produtos_tvm.update({
      where: { id },
      data: { deleted_at: new Date(), updated_at: new Date() }
    })
  }
}
```
