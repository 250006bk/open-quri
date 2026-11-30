import { describe, expect, it } from 'vitest'
import { checkSlides } from './check-slides'

const deck = (body: string) => `---\nmarp: true\ntheme: meridian\n---\n\n${body}`

const sequence = (messages: unknown[]) =>
  JSON.stringify({
    kind: 'sequence',
    title: 't',
    caption: 'c',
    actors: ['クライアント', 'API'],
    messages,
  })

describe('checkSlides', () => {
  it('スライドの枚数を数え、問題のないスライドは何も報告しない', async () => {
    const report = await checkSlides(deck('## 一枚目\n\n---\n\n## 二枚目\n'))

    expect(report).toMatchObject({ slides: 2, invalidFigures: [], figureIssues: [] })
  })

  it('形式に合わず描けない図を、スライドの番号（1 から）で報告する', async () => {
    const report = await checkSlides(
      deck('## 一枚目\n\n---\n\n## 二枚目\n\n```quri-figure\n{"kind": "sequence"}\n```\n')
    )

    expect(report.invalidFigures).toEqual([2])
  })

  it('描けるが作りが不自然な図を、スライドの番号と理由で報告する', async () => {
    const figure = sequence([
      { from: 1, to: 0, label: '応答', reply: true },
      { from: 0, to: 1, label: '要求' },
    ])
    const report = await checkSlides(deck(`## 一枚目\n\n\`\`\`quri-figure\n${figure}\n\`\`\`\n`))

    expect(report.figureIssues).toEqual([
      { slide: 1, issue: expect.stringContaining('「応答」は返事として描かれているが') },
    ])
  })
})
