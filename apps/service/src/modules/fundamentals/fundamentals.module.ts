import { Module } from '@nestjs/common'

import { AgentRunModule } from '@/infra/http/external/agent/agent-run.module'
import { FundamentalsDataModule } from '@/infra/http/external/fundamentals/fundamentals-data.module'

import { AssetModule } from '../assets/asset/asset.module'
import { MarketAssetModule } from '../assets/market-asset/market-asset.module'
import { WishlistModule } from '../assets/wishlist/wishlist.module'
import { StockInsightProcessor } from './adapters/jobs/stock-insight.consumer'
import { SyncFundamentalsCron } from './adapters/schedules/sync-fundamentals.cron'
import { GetPortfolioAnalysisUseCase } from './application/use-cases/get-portfolio-analysis'
import { GetScreenerUseCase } from './application/use-cases/get-screener'
import { GetStockAnalysisUseCase } from './application/use-cases/get-stock-analysis'
import { GetStockInsightUseCase } from './application/use-cases/get-stock-insight'
import { NotifyStockInsightUseCase } from './application/use-cases/notify-stock-insight'
import { PollStockInsightRunUseCase } from './application/use-cases/poll-stock-insight-run'
import { RequestStockInsightUseCase } from './application/use-cases/request-stock-insight'
import { StartStockInsightRunUseCase } from './application/use-cases/start-stock-insight-run'
import { SyncFundamentalsUseCase } from './application/use-cases/sync-fundamentals'
import { StockFundamentalsRepository } from './domain/stock-fundamentals.repository'
import { StockInsightRepository } from './domain/stock-insight.repository'
import { FundamentalsController } from './infra/fundamentals.controller'
import { PrismaStockFundamentalsRepository } from './infra/repositories/prisma.stock-fundamentals.repository'
import { PrismaStockInsightRepository } from './infra/repositories/prisma.stock-insight.repository'

@Module({
  imports: [
    AssetModule,
    WishlistModule,
    MarketAssetModule,
    FundamentalsDataModule,
    AgentRunModule
  ],
  controllers: [FundamentalsController],
  providers: [
    {
      provide: StockFundamentalsRepository,
      useClass: PrismaStockFundamentalsRepository
    },
    SyncFundamentalsUseCase,
    GetStockAnalysisUseCase,
    GetPortfolioAnalysisUseCase,
    GetScreenerUseCase,
    SyncFundamentalsCron,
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
