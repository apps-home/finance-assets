import { Module } from '@nestjs/common'

import { ExchangeRateModule } from '@/infra/http/external/exchange-rate/exchange-rate.module'

import { AssetModule } from '../assets/asset/asset.module'
import { CategoryModule } from '../assets/categories/category.module'
import { DividendModule } from '../dividends/dividend.module'
import { TransactionModule } from '../transactions/transaction.module'
import { DeleteTaxDeclaredPositionUseCase } from './application/use-cases/delete-tax-declared-position'
import { GetIncomeTaxReportUseCase } from './application/use-cases/get-income-tax-report'
import { SaveTaxDeclaredPositionUseCase } from './application/use-cases/save-tax-declared-position'
import { TaxDeclaredPositionRepository } from './domain/tax-declared-position.repository'
import { IncomeTaxController } from './infra/income-tax.controller'
import { PrismaTaxDeclaredPositionRepository } from './infra/repositories/prisma.tax-declared-position.repository'

@Module({
  imports: [
    AssetModule,
    CategoryModule,
    DividendModule,
    TransactionModule,
    ExchangeRateModule
  ],
  controllers: [IncomeTaxController],
  providers: [
    {
      provide: TaxDeclaredPositionRepository,
      useClass: PrismaTaxDeclaredPositionRepository
    },
    GetIncomeTaxReportUseCase,
    SaveTaxDeclaredPositionUseCase,
    DeleteTaxDeclaredPositionUseCase
  ]
})
export class IncomeTaxModule {}
