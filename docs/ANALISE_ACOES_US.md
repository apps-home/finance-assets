# Análise Fundamentalista de Ações US

> A **etapa 1 está implementada** (ver `apps/service/AGENTS.md`); a etapa 2 (ranking) não. Fontes testadas e filtros simulados em 09/12/2026 com as 220 maiores empresas listadas nos EUA. Segue o que já existe para ações BR e FIIs em `modules/fundamentals`.

---

## 1. Objetivo e Escopo

Dar às ações da categoria `VARIABLE_US` a mesma leitura das ações BR: nota X/6, informações complementares fora da nota e avisos quando um número engana.

| Etapa 1: minhas ações | Etapa 2: ranking | Fica para depois |
|---|---|---|
| Análise das ações US da carteira e da wishlist | "Descobrir (EUA)" com empresas de US$ 10 bi ou mais | ETFs (VOO, QQQ): não têm lucro nem balanço próprios |
| Nota em `/assets` e `/wishlist`, seção no detalhe | Adicionar à wishlist | FFO de REITs (seção 7) |
| Aba "Ações US" em `/analysis` | | Análise qualitativa do Hermes (prompt próprio) |

Faça a etapa 1 primeiro: são poucas chamadas ao Yahoo e já serve para validar os filtros com as suas ações.

---

## 2. Por Que Não Usar os Filtros das Ações BR

Com os filtros atuais, só **1 das 220** empresas tiraria 6/6, e só **5** passam no DY > 6%. A mediana do DY é 1,2%: empresas americanas devolvem dinheiro ao acionista mais por **recompra de ações** do que por dividendo.

Distribuição das 220 (percentis; `n` = empresas com o dado):

| Indicador | n | 10% | 25% | 50% | 75% | 90% |
|---|---|---|---|---|---|---|
| P/L | 185 | 8,5 | 14,2 | 22,9 | 34,8 | 49,8 |
| ROE (%) | 206 | 9,2 | 12,5 | 19,7 | 35,6 | 65,1 |
| Margem líquida (%) | 219 | 6,1 | 10,5 | 18,1 | 29,6 | 39,3 |
| Dívida líquida / EBIT | 182 | -0,2 | 0,4 | 1,5 | 3,4 | 4,8 |
| CAGR do lucro (%) | 187 | -19,7 | 0,4 | 10,9 | 22,8 | 37,6 |
| Dividend Yield (%) | 185 | 0,0 | 0,4 | 1,2 | 2,5 | 3,7 |
| Retorno ao acionista (%) | 185 | 0,0 | 1,4 | 3,1 | 5,1 | 7,7 |

---

## 3. Filtros Propostos

| Filtro | Regra | Passam (de 220) | Cálculo |
|---|---|---|---|
| P/L | > 0 e ≤ 25 | 93 | valor de mercado ÷ lucro de 12 meses |
| ROE | ≥ 15% | 135 | lucro de 12 meses ÷ patrimônio do último trimestre |
| Margem líquida | ≥ 10% | 171 | lucro ÷ receita, ambos de 12 meses |
| Dívida líquida / EBIT | < 3 | 128 | (dívida total − caixa) ÷ EBIT de 12 meses |
| CAGR do lucro | ≥ 5% | 127 | `calcProfitCagr`, que já existe (3 anos na prática) |
| **Retorno ao acionista** | ≥ 2% | 121 | (dividendos + recompras − emissões) ÷ valor de mercado |

O **retorno ao acionista** entra no lugar do DY. O DY continua visível nas informações complementares.

**Resultado da simulação** (empresas por nota):

| Nota | 0 | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|---|
| Filtros BR | 9 | 22 | 36 | 70 | 72 | 10 | 1 |
| Filtros US propostos | 7 | 17 | 27 | 47 | 61 | 47 | 14 |

Passaram nos 6: NVDA, CAT, NFLX, QCOM, ACN, CB, CRM, PGR, METAM, SCCO, AEM, BAM, TRV e ADBE. A simulação ainda não converte moedas (seção 5), então empresas como a TSM perderam dois filtros por falta de dado.

### Fora da nota

- **Complementares:** DY, caixa livre ÷ valor de mercado, P/VP, ROIC, payout, caixa livre ÷ lucro e maior trimestre (`calcEarningsQuality` já faz os três últimos).
- **Avisos:** ROE > 60% (patrimônio encolhido por recompras: a AAPL tem 118%); CAGR > 100% (base baixa: a NVDA tem 202%); retorno ao acionista maior que o caixa livre (pago com dívida ou caixa).

---

## 4. Fontes de Dados

| Fonte | Para que serve | Teste |
|---|---|---|
| **Yahoo** `ws/fundamentals-timeseries/v1/finance/timeseries/{símbolo}` | Resultados e balanço, uma chamada por empresa | 220 de 220 responderam, com 350 ms entre chamadas. Já usado no CAGR das ações BR |
| **Nasdaq** `api.nasdaq.com/api/screener/stocks?tableonly=true&limit=25&offset=0&download=true` | Todas as ações numa chamada: símbolo, nome, preço, volume, valor de mercado, país e setor | 7.334 linhas, 2,3 MB, ~2 s; 963 com US$ 10 bi ou mais |
| Yahoo `v10/quoteSummary` e `v7/quote` | — | **401**: exigem crumb. Não usar |
| SEC `data.sec.gov/api/xbrl/frames` | Plano B oficial: um indicador de todas as empresas por chamada (5.734 no lucro de 2025) | Funciona, mas é preciso montar os 12 meses e tratar nomes de conta que variam. A lista de tickers deu 403 com um User-Agent genérico: a SEC pede um contato nele, e **essa escolha é sua** |

Yahoo e Nasdaq **não são APIs oficiais**. Vale a regra do Fundamentus: falha devolve `null`, o snapshot anterior continua valendo e a web mostra "indisponível".

### Campos do Yahoo

Peça tudo numa chamada (`type=` separado por vírgula) e use o último ponto de cada série:

| Uso | Séries |
|---|---|
| Lucro, EBIT e caixa livre de 12 meses | `trailingNetIncome`, `trailingEBIT`, `trailingFreeCashFlow` |
| Receita | `trailingOperatingRevenue` |
| Dividendos e recompras | `trailingCashDividendsPaid`, `trailingNetCommonStockIssuance` (os dois vêm **negativos** quando o dinheiro sai) |
| Balanço | `quarterlyStockholdersEquity`, `quarterlyTotalDebt`, `quarterlyCashAndCashEquivalents` |
| CAGR e qualidade do lucro | `annualNetIncome`, `annualFreeCashFlow`, `annualCashDividendsPaid`, `quarterlyNetIncome` |
| ROIC | `annualInvestedCapital` |

**Vêm vazios** (confirmado pedindo um a um para a AAPL): `TotalRevenue` (use `OperatingRevenue`), `EBITDA`, `DilutedEPS`, `trailingMarketCap` e `trailingPeRatio`. Por isso o P/L é calculado, e o valor de mercado vem da Nasdaq.

Sem a série `trailing`, a simulação usou a `annual` correspondente. Na implementação, marque isso na nota do indicador (ex.: "em 2025").

---

## 5. Armadilhas Encontradas

1. **Moeda do balanço.** 34 das 220 publicam em outra moeda (TSM em TWD, NVO em DKK, além de EUR, CAD, JPY, GBP…), enquanto o valor de mercado está em dólar. Sem converter, o P/L sai absurdo. Compare o `currencyCode` de cada ponto com USD e converta pelo câmbio do Yahoo (`v8/finance/chart/TWDUSD=X`; testado com TWD, DKK e EUR). Sem câmbio, P/L e retorno ao acionista ficam `MISSING`. ROE, margem, dívida/EBIT e CAGR são razões na mesma moeda e não precisam de conversão.
2. **Patrimônio negativo.** 13 empresas, por causa de recompras (MCD, SBUX, LOW, BKNG, ABBV, PM…). O ROE não faz sentido: `MISSING` com aviso, não reprovação.
3. **Bancos e seguradoras.** 28 das 38 empresas de "Finance" ficaram sem dívida/EBIT (o JPM, por exemplo, não tem EBIT no Yahoo): `MISSING`, como nos bancos BR. Também não mostre caixa livre (JPM: −US$ 84 bi em 12 meses).
4. **Duas classes da mesma empresa.** GOOGL/GOOG e BRK.A/BRK.B têm os mesmos resultados. No ranking, mostre só a classe mais líquida.
5. **Símbolos.** O app aceita `BRK.B`, o Yahoo usa `BRK-B` e a Nasdaq, `BRK/B`. O `toYahooSymbol` já resolve o Yahoo; falta o da Nasdaq. O `B3_TICKER_PATTERN` não serve: use algo como `/^[A-Za-z]{1,5}([.-][A-Za-z])?$/`.
6. **ETFs.** O Yahoo responde 200, mas com tudo vazio (testado com VOO). Mostre "Não se aplica a ETFs". O `instrumentType` do `v8/finance/chart` diz o tipo (`EQUITY` na AAPL, `ETF` no VOO). A tabela da Nasdaq não traz o VOO.
7. **Sem `trailing` nem `annual`.** 1 das 220 veio sem nenhum dado: CCZ, um título da Comcast que a Nasdaq lista junto com as ações. Veredito `NO_DATA`, e fora do ranking.
8. **Volume da Nasdaq é de um dia só.** Como filtro de liquidez, o piso de US$ 10 bi já basta.

---

## 6. Implementação

### Banco (`packages/lib-finance-assets-db`)

Tabela `us_stock_fundamentals`, global e com um registro por ticker, como `stock_fundamentals`: `ticker`, `companyName`, `sector`, `country`, `price`, `marketCap` (USD), `reportCurrency`, os valores calculados (P/L, ROE, margem, dívida/EBIT, CAGR e anos, retorno ao acionista, DY e demais complementares), `quoteFetchedAt` (Nasdaq) e `earningsUpdatedAt` (Yahoo).

Guarde também o lucro de 12 meses e o total devolvido ao acionista, já em dólar: assim o P/L e o retorno são recalculados todo dia com o valor de mercado novo, sem chamar o Yahoo.

### API (`apps/service`)

| O que criar | Reaproveita |
|---|---|
| `NasdaqUsQuotesProvider` (tabela de ações) | Padrão do `fundamentus-fii.provider.ts`: `null` em falha, parser exportado com spec |
| `YahooUsFinancialsProvider` | `yahoo-profit-history.provider.ts`: extraia o `readSeries` e o `readAnnual` para um arquivo comum |
| `domain/us-screening.ts` | `summarizeScreening`, `IndicatorResult` e `IndicatorUnit`, já genéricos |
| `domain/us-ratios.ts` (cálculos e conversão de moeda) | `calcProfitCagr` e `calcEarningsQuality`, sem mudança |
| `GetUsPortfolioAnalysis`, `GetUsStockAnalysis` e, na etapa 2, `GetUsScreener` | `listTrackedItems(…, CategoryType.VARIABLE_US)` e `latestFetchedAt` |
| `UsFundamentalsController` em `fundamentals/us` (`/portfolio`, `/:ticker`, `/screener`) | Registre **antes** do `FundamentalsController`, como o de FIIs |

**Sync:** todo dia útil, uma chamada à Nasdaq; em seguida o Yahoo, só para quem passou de 7 dias, com 1 s entre chamadas. Use um cron próprio, longe do das 20h, para não somar chamadas ao Yahoo no mesmo momento.

- Etapa 1: só as ações US em uso (`MarketAssetRepository.findAllInUse`), alguns segundos.
- Etapa 2: ~960 empresas, cerca de 16 minutos por semana. Divida em lotes por dia se o Yahoo começar a responder 429.

### Web (`apps/web`)

- `/analysis?classe=us`: terceira opção em `AnalysisClient`, com um `UsAnalysisPanel` no molde do `FiiAnalysisPanel`.
- `ScreeningSummary`, `ComplementaryIndicators`, `IndicatorValue` e `AnalysisScoreBadge` já servem. Os valores em dinheiro hoje saem sempre em `R$` (`formatAbbreviatedCurrency`): aceite a moeda.
- Nota em `AssetTableRow` e `WishlistTable`, e seção nos dois sheets de detalhe, para `CategoryType.VARIABLE_US`.
- Use o `getOrNull` de `features/fundamentals/api` na busca por ticker: um 404 comum redireciona para `/not-found`.
- Links externos: Status Invest (`/acoes/eua/<ticker>`, **a confirmar**) e Yahoo Finance no lugar do Fundamentus.

---

## 7. REITs

Ações como O e AMT passam pelos mesmos filtros, mas a depreciação dos imóveis reduz o lucro contábil e distorce P/L e payout: a O lucrou US$ 1,4 bi em 12 meses e pagou US$ 3,0 bi em dividendos, com US$ 4,1 bi de caixa livre. Por ora, mostre um aviso quando o setor da Nasdaq for `Real Estate`. Um filtro próprio, com FFO, fica para depois, como foi feito com os FIIs. O setor também inclui empresas que não são REITs, então não o use para mudar a nota.

---

## 8. Testes

- **Parsers:** recorte real da Nasdaq (AAPL, BRK/B, TSM, uma sem valor de mercado) e do Yahoo (AAPL, JPM, TSM, MCD, VOO).
- **Filtros:** valor no limite e logo fora dele, em cada regra.
- **Casos da seção 5:** moeda diferente com e sem câmbio, patrimônio negativo, banco sem EBIT, ETF, duas classes.
- **Sinais:** dividendos e recompras negativos viram retorno positivo; emissão líquida (GOOGL: −0,8%) fica negativa.

**Conferência manual** (valores de 09/12/2026; mudam com o preço):

| Ticker | P/L | ROE | Margem | Dív./EBIT | CAGR | Retorno |
|---|---|---|---|---|---|---|
| MSFT | 23,8 | 30,3% | 41,2% | 0,2 | 22,7% | 1,4% |
| KO | 28,3 | 39,1% | 28,7% | 1,5 | 11,2% | 2,9% |
| JPM | 12,6 | 17,7% | 33,2% | — | 14,8% | 5,1% |
| PFE | 40,1 | 4,5% | 6,3% | 8,7 | -37,2% | 6,1% |

---

## 9. Checklist

**Decidir antes**
- [x] Limites dos filtros (seção 3): os propostos.
- [x] Só a etapa 1.

**Confirmar com uma chamada**
- [x] Câmbio do Yahoo para TWD, DKK e EUR.
- [x] `instrumentType` de um ETF (`ETF`).
- [x] Valor de mercado da Nasdaq para ADRs: na TSM é o da empresa inteira (US$ 1,77 tri ÷ US$ 341,20 × 5 ações por ADR ≈ 25,9 bi de ações, igual ao balanço).
- [ ] Endereço da página de ações US no Status Invest.
- [x] Nasdaq e Yahoo respondem a partir da VM (10/12/2026). Com User-Agent de navegador o Yahoo devolve 429: use `Mozilla/5.0`.

**Etapa 1**
- [x] Tabela e migration; `pnpm build:db`.
- [x] Providers, cálculos, filtros e casos de uso, com specs.
- [x] Controller, cron e web.
- [x] `AGENTS.md` do service e do lib.

**Colocar no ar**
- [ ] Commit e push do lib, depois do projeto.
- [ ] Migration no Neon e na produção **antes** de publicar.
- [ ] Publicar o Service e só depois a Web: a Web nova com a API antiga recebe 404 em Meus Ativos.

**Etapa 2**
- [ ] Sync das ~960 empresas e tempo real de execução.
- [ ] Ranking: uma classe por empresa, menos avisos primeiro no empate.
