import { Module } from '@nestjs/common'

import { AgentRunModule } from '@/infra/http/external/agent/agent-run.module'
import { FundamentalsDataModule } from '@/infra/http/external/fundamentals/fundamentals-data.module'

import { AssetModule } from '../assets/asset/asset.module'
import { MarketAssetModule } from '../assets/market-asset/market-asset.module'
import { WishlistModule } from '../assets/wishlist/wishlist.module'
import { StockInsightProcessor } from './adapters/jobs/stock-insight.consumer'
import { SyncFundamentalsCron } from './adapters/schedules/sync-fundamentals.cron'
import { SyncUsFundamentalsCron } from './adapters/schedules/sync-us-fundamentals.cron'
import { GetFiiAnalysisUseCase } from './application/use-cases/get-fii-analysis'
import { GetFiiPortfolioAnalysisUseCase } from './application/use-cases/get-fii-portfolio-analysis'
import { GetFiiScreenerUseCase } from './application/use-cases/get-fii-screener'
import { GetPortfolioAnalysisUseCase } from './application/use-cases/get-portfolio-analysis'
import { GetScreenerUseCase } from './application/use-cases/get-screener'
import { GetStockAnalysisUseCase } from './application/use-cases/get-stock-analysis'
import { GetStockInsightUseCase } from './application/use-cases/get-stock-insight'
import { GetUsPortfolioAnalysisUseCase } from './application/use-cases/get-us-portfolio-analysis'
import { GetUsStockAnalysisUseCase } from './application/use-cases/get-us-stock-analysis'
import { NotifyStockInsightUseCase } from './application/use-cases/notify-stock-insight'
import { PollStockInsightRunUseCase } from './application/use-cases/poll-stock-insight-run'
import { RequestStockInsightUseCase } from './application/use-cases/request-stock-insight'
import { StartStockInsightRunUseCase } from './application/use-cases/start-stock-insight-run'
import { SyncFiiFundamentalsUseCase } from './application/use-cases/sync-fii-fundamentals'
import { SyncFundamentalsUseCase } from './application/use-cases/sync-fundamentals'
import { SyncUsFundamentalsUseCase } from './application/use-cases/sync-us-fundamentals'
import { FiiFundamentalsRepository } from './domain/fii-fundamentals.repository'
import { StockFundamentalsRepository } from './domain/stock-fundamentals.repository'
import { StockInsightRepository } from './domain/stock-insight.repository'
import { UsStockFundamentalsRepository } from './domain/us-stock-fundamentals.repository'
import { FiiFundamentalsController } from './infra/fii-fundamentals.controller'
import { FundamentalsController } from './infra/fundamentals.controller'
import { PrismaFiiFundamentalsRepository } from './infra/repositories/prisma.fii-fundamentals.repository'
import { PrismaStockFundamentalsRepository } from './infra/repositories/prisma.stock-fundamentals.repository'
import { PrismaStockInsightRepository } from './infra/repositories/prisma.stock-insight.repository'
import { PrismaUsStockFundamentalsRepository } from './infra/repositories/prisma.us-stock-fundamentals.repository'
import { UsFundamentalsController } from './infra/us-fundamentals.controller'

@Module({
  imports: [
    AssetModule,
    WishlistModule,
    MarketAssetModule,
    FundamentalsDataModule,
    AgentRunModule
  ],
  controllers: [
    FiiFundamentalsController,
    UsFundamentalsController,
    FundamentalsController
  ],
  providers: [
    {
      provide: StockFundamentalsRepository,
      useClass: PrismaStockFundamentalsRepository
    },
    SyncFundamentalsUseCase,
    GetStockAnalysisUseCase,
    GetPortfolioAnalysisUseCase,
    GetScreenerUseCase,
    {
      provide: FiiFundamentalsRepository,
      useClass: PrismaFiiFundamentalsRepository
    },
    SyncFiiFundamentalsUseCase,
    GetFiiAnalysisUseCase,
    GetFiiPortfolioAnalysisUseCase,
    GetFiiScreenerUseCase,
    SyncFundamentalsCron,
    {
      provide: UsStockFundamentalsRepository,
      useClass: PrismaUsStockFundamentalsRepository
    },
    SyncUsFundamentalsUseCase,
    GetUsStockAnalysisUseCase,
    GetUsPortfolioAnalysisUseCase,
    SyncUsFundamentalsCron,
    {
      provide: StockInsightRepository,
      useClass: PrismaStockInsightRepository
    },
    GetStockInsightUseCase,
    RequestStockInsightUseCase,
    StartStockInsightRunUseCase,
    PollStockInsightRunUseCase,
    NotifyStockInsightUseCase,
    StockInsightProcessor
  ]
})
export class FundamentalsModule {}
