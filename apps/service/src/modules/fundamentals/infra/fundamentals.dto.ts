import { Expose, Type } from 'class-transformer'
import {
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min
} from 'class-validator'

/** Ticker de ação da B3: 4 letras + 1 ou 2 dígitos (ex.: WEGE3, TAEE11) */
export const B3_TICKER_PATTERN = /^[A-Za-z]{4}\d{1,2}$/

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

export class RequestStockInsightDTO {
  /** Refaz mesmo com uma análise válida */
  @IsOptional()
  @IsBoolean({ message: 'force deve ser verdadeiro ou falso' })
  force?: boolean
}
