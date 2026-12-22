import { Expose, Type } from 'class-transformer'
import { IsInt, IsNumber, IsUUID, Max, Min } from 'class-validator'

export class IncomeTaxParamsDTO {
  @Expose()
  @Type(() => Number)
  @IsInt({ message: 'O ano deve ser um número inteiro' })
  @Min(2015, { message: 'O ano deve ser a partir de 2015' })
  @Max(2100, { message: 'O ano é inválido' })
  year: number
}

export class SaveTaxDeclaredPositionDTO {
  @Expose()
  @IsUUID('4', { message: 'O ativo é inválido' })
  assetId: string

  @Expose()
  @IsInt({ message: 'O ano deve ser um número inteiro' })
  @Min(2014, { message: 'O ano deve ser a partir de 2014' })
  @Max(2100, { message: 'O ano é inválido' })
  year: number

  @Expose()
  @IsNumber(
    { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 8 },
    { message: 'A quantidade deve ser um número válido' }
  )
  @Min(0, { message: 'A quantidade não pode ser negativa' })
  @Max(999_999_999_999, { message: 'A quantidade é alta demais' })
  quantity: number

  @Expose()
  @IsNumber(
    { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 },
    { message: 'O valor declarado deve ser um número válido' }
  )
  @Min(0, { message: 'O valor declarado não pode ser negativo' })
  @Max(9_999_999_999_999, { message: 'O valor declarado é alto demais' })
  costInBrl: number
}
