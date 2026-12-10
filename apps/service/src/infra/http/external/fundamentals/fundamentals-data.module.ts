import { HttpModule } from '@nestjs/axios'
import { Module } from '@nestjs/common'

import { FiiDataGateway } from '@/core/http/external/fundamentals/fii-data.gateway'
import { FundamentalsDataGateway } from '@/core/http/external/fundamentals/fundamentals-data.gateway'
import { ProfitHistoryGateway } from '@/core/http/external/fundamentals/profit-history.gateway'

import { FundamentusFiiProvider } from './fundamentus-fii.provider'
import { FundamentusFundamentalsProvider } from './fundamentus-fundamentals.provider'
import { YahooProfitHistoryProvider } from './yahoo-profit-history.provider'

@Module({
  imports: [HttpModule],
  providers: [
    {
      provide: FundamentalsDataGateway,
      useClass: FundamentusFundamentalsProvider
    },
    { provide: FiiDataGateway, useClass: FundamentusFiiProvider },
    { provide: ProfitHistoryGateway, useClass: YahooProfitHistoryProvider }
  ],
  exports: [FundamentalsDataGateway, FiiDataGateway, ProfitHistoryGateway]
})
export class FundamentalsDataModule {}
