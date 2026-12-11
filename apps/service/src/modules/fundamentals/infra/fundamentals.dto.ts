import { Expose, Type } from 'class-transformer'
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min
} from 'class-validator'

import { FII_KINDS, type FiiKind } from '../domain/fii-kind'
import { US_TICKER_PATTERN } from '../domain/us-ticker'

/** Ticker da B3: 4 letras + 1 ou 2 dígitos (ex.: WEGE3, HGLG11) */
export const B3_TICKER_PATTERN = /^[A-Za-z]{4}\d{1,2}$/

export class UsTickerParamDTO {
  @Matches(US_TICKER_PATTERN, { message: 'Ticker inválido' })
  ticker: string
}

export class TickerParamDTO {
  @Matches(B3_TICKER_PATTERN, { message: 'Ticker inválido' })
  ticker: string
}

export class ScreenerParamsDTO {
  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  search?: string

  @Expose()
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'minPassed deve ser um inteiro' })
  @Min(0)
  @Max(6)
  minPassed?: number

  @Expose()
  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'minLiquidity deve ser um número' })
  @Min(0)
  minLiquidity?: number
}

export class FiiScreenerParamsDTO {
  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  search?: string

  @Expose()
  @IsOptional()
  @IsIn(FII_KINDS, { message: 'kind inválido' })
  kind?: FiiKind

  @Expose()
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'maxMissed deve ser um inteiro' })
  @Min(0)
  @Max(6)
  maxMissed?: number

  @Expose()
  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'minLiquidity deve ser um número' })
  @Min(0)
  minLiquidity?: number
}

export class RequestStockInsightDTO {
  /** Refaz mesmo com uma análise válida */
  @IsOptional()
  @IsBoolean({ message: 'force deve ser verdadeiro ou falso' })
  force?: boolean
}
