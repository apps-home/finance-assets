import { faker } from '@faker-js/faker'
import { type INestApplication, ValidationPipe } from '@nestjs/common'
import { Test, type TestingModule } from '@nestjs/testing'
import request from 'supertest'
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest'

import { AppModule } from '@/app.module'
import { DomainJobPublisher } from '@/core/domain/queue/domain-job-publisher.interface'
import { ExchangeRateGateway } from '@/core/http/external/exchange-rate/exchange-rate.gateway'
import { AllExceptionsFilter } from '@/infra/http/all-exceptions.filter'

describe('Income tax (E2E)', () => {
  let app: INestApplication
  let api: ReturnType<typeof request.agent>

  const userId = faker.string.uuid()

  const mockPrismaAuth = {
    user: { findUnique: vi.fn(), findMany: vi.fn() },
    session: { findUnique: vi.fn() }
  }

  const mockPrismaFinanceAssets = {
    asset: { findFirst: vi.fn(), findMany: vi.fn() },
    assetTransaction: { findMany: vi.fn() },
    assetDividend: { findMany: vi.fn() },
    taxDeclaredPosition: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      upsert: vi.fn(),
      delete: vi.fn()
    }
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule]
    })
      .overrideProvider('prismaAuth')
      .useValue(mockPrismaAuth)
      .overrideProvider('prismaFinanceAssets')
      .useValue(mockPrismaFinanceAssets)
      .overrideProvider(DomainJobPublisher)
      .useValue({ publish: vi.fn(), publishBulk: vi.fn() })
      .overrideProvider(ExchangeRateGateway)
      .useValue({ getUsdRates: vi.fn().mockResolvedValue([]) })
      .compile()

    app = moduleFixture.createNestApplication()

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true
      })
    )

    app.useGlobalFilters(new AllExceptionsFilter())

    await app.init()

    api = request.agent(app.getHttpServer())
    api.set('Authorization', 'Bearer valid-session-token')
  })

  beforeEach(() => {
    vi.clearAllMocks()

    mockPrismaAuth.session.findUnique.mockResolvedValue({
      userId,
      expiresAt: new Date(Date.now() + 60_000)
    })
  })

  afterAll(async () => {
    await app.close()
  })

  it('GET /income-tax — should return 401 without a session token', async () => {
    const response = await request(app.getHttpServer()).get(
      '/income-tax?year=2025'
    )

    expect(response.status).toBe(401)
  })

  it('GET /income-tax — should read only the data of the session user', async () => {
    mockPrismaFinanceAssets.asset.findMany.mockResolvedValue([])
    mockPrismaFinanceAssets.assetTransaction.findMany.mockResolvedValue([])
    mockPrismaFinanceAssets.assetDividend.findMany.mockResolvedValue([])
    mockPrismaFinanceAssets.taxDeclaredPosition.findMany.mockResolvedValue([])

    const response = await api.get('/income-tax?year=2025')

    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({
      year: 2025,
      isPartial: false,
      assets: [],
      income: { sections: [] }
    })

    for (const { findMany } of [
      mockPrismaFinanceAssets.asset,
      mockPrismaFinanceAssets.assetTransaction,
      mockPrismaFinanceAssets.assetDividend,
      mockPrismaFinanceAssets.taxDeclaredPosition
    ]) {
      expect(JSON.stringify(findMany.mock.calls[0])).toContain(userId)
    }
  })

  it('GET /income-tax — should return 400 without a year', async () => {
    const response = await api.get('/income-tax')

    expect(response.status).toBe(400)
  })

  it('PUT /income-tax/declared-positions — should return 400 for a negative cost', async () => {
    const response = await api.put('/income-tax/declared-positions').send({
      assetId: faker.string.uuid(),
      year: 2025,
      quantity: 10,
      costInBrl: -1
    })

    expect(response.status).toBe(400)
    expect(
      mockPrismaFinanceAssets.taxDeclaredPosition.upsert
    ).not.toHaveBeenCalled()
  })

  it('PUT /income-tax/declared-positions — should return 404 for an asset of another user', async () => {
    mockPrismaFinanceAssets.asset.findFirst.mockResolvedValue(null)

    const response = await api.put('/income-tax/declared-positions').send({
      assetId: faker.string.uuid(),
      year: 2025,
      quantity: 10,
      costInBrl: 100
    })

    expect(response.status).toBe(404)
    expect(
      mockPrismaFinanceAssets.taxDeclaredPosition.upsert
    ).not.toHaveBeenCalled()
  })

  it('DELETE /income-tax/declared-positions/:id — should return 404 for a position of another user', async () => {
    mockPrismaFinanceAssets.taxDeclaredPosition.findFirst.mockResolvedValue(
      null
    )

    const response = await api.delete(
      `/income-tax/declared-positions/${faker.string.uuid()}`
    )

    expect(response.status).toBe(404)
    expect(
      mockPrismaFinanceAssets.taxDeclaredPosition.delete
    ).not.toHaveBeenCalled()
  })
})
