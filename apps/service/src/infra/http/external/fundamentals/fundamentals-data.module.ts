import { HttpModule } from '@nestjs/axios'
import { Module } from '@nestjs/common'

import { FiiDataGateway } from '@/core/http/external/fundamentals/fii-data.gateway'
import { FundamentalsDataGateway } from '@/core/http/external/fundamentals/fundamentals-data.gateway'
import { ProfitHistoryGateway } from '@/core/http/external/fundamentals/profit-history.gateway'
import { UsFinancialsGateway } from '@/core/http/external/fundamentals/us-financials.gateway'
import { UsQuotesGateway } from '@/core/http/external/fundamentals/us-quotes.gateway'

import { FundamentusFiiProvider } from './fundamentus-fii.provider'
import { FundamentusFundamentalsProvider } from './fundamentus-fundamentals.provider'
import { NasdaqUsQuotesProvider } from './nasdaq-us-quotes.provider'
import { YahooProfitHistoryProvider } from './yahoo-profit-history.provider'
import { YahooUsFinancialsProvider } from './yahoo-us-financials.provider'

@Module({
  imports: [HttpModule],
  providers: [
    {
      provide: FundamentalsDataGateway,
      useClass: FundamentusFundamentalsProvider
    },
    { provide: FiiDataGateway, useClass: FundamentusFiiProvider },
    { provide: ProfitHistoryGateway, useClass: YahooProfitHistoryProvider },
    { provide: UsQuotesGateway, useClass: NasdaqUsQuotesProvider },
    { provide: UsFinancialsGateway, useClass: YahooUsFinancialsProvider }
  ],
  exports: [
    FundamentalsDataGateway,
    FiiDataGateway,
    ProfitHistoryGateway,
    UsQuotesGateway,
    UsFinancialsGateway
  ]
})
export class FundamentalsDataModule {}
