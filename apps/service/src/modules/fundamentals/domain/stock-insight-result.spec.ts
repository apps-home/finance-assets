import { describe, expect, it } from 'vitest'

import { parseAgentOutput } from './stock-insight-result'

const valid = {
  businessSummary:
    'Fabricante de motores elétricos e equipamentos industriais.',
  strengths: ['Margens altas', 'Presença global'],
  risks: ['Ciclo industrial', 'Câmbio'],
  filterNotes: [
    { key: 'dividendYield', comment: 'Empresa de crescimento, paga pouco.' }
  ],
  news: [
    {
      title: 'Resultado do 3T',
      url: 'https://ri.exemplo.com.br/3t26',
      date: '2026-10-22',
      takeaway: 'Receita cresceu 10%.'
    }
  ],
  questions: ['Qual o peso do mercado externo?']
}

describe('parseAgentOutput', () => {
  it('should read the last <result> block', () => {
    const output = `Pesquisei as fontes.\n<result>{"old": true}</result>\nVersão final:\n<result>\n${JSON.stringify(valid)}\n</result>`

    expect(parseAgentOutput(output)).toEqual({ ok: true, result: valid })
  })

  it('should accept a fenced block and a bare JSON object', () => {
    expect(
      parseAgentOutput(
        `<result>\n\`\`\`json\n${JSON.stringify(valid)}\n\`\`\`\n</result>`
      )
    ).toEqual({ ok: true, result: valid })
    expect(parseAgentOutput(JSON.stringify(valid))).toEqual({
      ok: true,
      result: valid
    })
  })

  it('should drop news without https and unknown filter keys', () => {
    const output = `<result>${JSON.stringify({
      ...valid,
      filterNotes: [
        ...valid.filterNotes,
        { key: 'ebitda', comment: 'Não existe' }
      ],
      news: [
        ...valid.news,
        { title: 'Sem TLS', url: 'http://exemplo.com', takeaway: 'x' },
        { title: 'Script', url: 'javascript:alert(1)', takeaway: 'x' }
      ]
    })}</result>`

    const parsed = parseAgentOutput(output)

    expect(parsed.ok && parsed.result.news).toEqual(valid.news)
    expect(parsed.ok && parsed.result.filterNotes).toEqual(valid.filterNotes)
  })

  it('should cut long lists', () => {
    const parsed = parseAgentOutput(
      JSON.stringify({ ...valid, risks: ['1', '2', '3', '4', '5', '6', '7'] })
    )

    expect(parsed.ok && parsed.result.risks).toHaveLength(5)
  })

  it('should fail without a result block, with broken JSON or missing fields', () => {
    expect(parseAgentOutput('Não consegui analisar.')).toEqual({
      ok: false,
      error: 'Resposta do agente sem o bloco <result>'
    })
    expect(parseAgentOutput('<result>{"businessSummary": </result>')).toEqual({
      ok: false,
      error: 'Resposta do agente com JSON inválido'
    })
    expect(
      parseAgentOutput(
        `<result>${JSON.stringify({ ...valid, risks: [] })}</result>`
      )
    ).toEqual({ ok: false, error: 'Resposta do agente fora do formato' })
  })
})
