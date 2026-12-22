import { HttpModule } from '@nestjs/axios'
import { Module } from '@nestjs/common'

import { ExchangeRateGateway } from '@/core/http/external/exchange-rate/exchange-rate.gateway'

import { BcbExchangeRateProvider } from './bcb-exchange-rate.provider'

@Module({
  // É consultado durante o pedido do usuário: melhor avisar que falhou do que
  // deixar a página esperando
  imports: [HttpModule.register({ timeout: 12_000 })],
  providers: [
    { provide: ExchangeRateGateway, useClass: BcbExchangeRateProvider }
  ],
  exports: [ExchangeRateGateway]
})
export class ExchangeRateModule {}
