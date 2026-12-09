import { HttpModule } from '@nestjs/axios'
import { Module } from '@nestjs/common'

import { FundamentalsDataGateway } from '@/core/http/external/fundamentals/fundamentals-data.gateway'
import { ProfitHistoryGateway } from '@/core/http/external/fundamentals/profit-history.gateway'

import { FundamentusFundamentalsProvider } from './fundamentus-fundamentals.provider'
import { YahooProfitHistoryProvider } from './yahoo-profit-history.provider'

@Module({
  imports: [HttpModule],
  providers: [
    {
      provide: FundamentalsDataGateway,
      useClass: FundamentusFundamentalsProvider
    },
    { provide: ProfitHistoryGateway, useClass: YahooProfitHistoryProvider }
  ],
  exports: [FundamentalsDataGateway, ProfitHistoryGateway]
})
export class FundamentalsDataModule {}
