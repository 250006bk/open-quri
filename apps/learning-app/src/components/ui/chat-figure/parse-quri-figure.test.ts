import { describe, expect, it } from 'vitest'
import { quriFigureExamples } from './chat-figure.fixtures'
import { parseQuriFigure } from './parse-quri-figure'

const json = (value: unknown) => JSON.stringify(value)

describe('parseQuriFigure', () => {
  it.each(Object.entries(quriFigureExamples))(
    'モデルが書いた %s の図の形式を読み取れる',
    (_, figure) => {
      expect(parseQuriFigure(json(figure))).toEqual(figure)
    }
  )

  it('JSON として読めないときは null を返す', () => {
    expect(parseQuriFigure('{"kind": "steps",')).toBeNull()
  })

  it('決めていない種類は null を返す', () => {
    expect(parseQuriFigure(json({ kind: 'pie', caption: '円グラフ' }))).toBeNull()
  })

  it('図の説明（caption）がないときは null を返す', () => {
    const figure: Record<string, unknown> = { ...quriFigureExamples.steps }
    delete figure.caption
    expect(parseQuriFigure(json(figure))).toBeNull()
  })

  it('決めていない項目（色の値など）があるときは null を返す', () => {
    expect(parseQuriFigure(json({ ...quriFigureExamples.bars, color: '#ff0000' }))).toBeNull()
  })

  it('式の線があるのに x の範囲がないときは null を返す', () => {
    const figure = { ...quriFigureExamples.function_plot, x: { label: '時間' } }
    expect(parseQuriFigure(json(figure))).toBeNull()
  })

  it('計算器で読めない式があるときは null を返す', () => {
    const figure = {
      ...quriFigureExamples.function_plot,
      series: [{ label: '線', expr: 'alert(1)' }],
    }
    expect(parseQuriFigure(json(figure))).toBeNull()
  })

  it('対数の棒グラフに 0 以下の値があるときは null を返す', () => {
    const figure = {
      ...quriFigureExamples.bars,
      y_scale: 'log',
      items: [
        { label: 'A', value: 0 },
        { label: 'B', value: 10 },
      ],
    }
    expect(parseQuriFigure(json(figure))).toBeNull()
  })

  it('存在しない登場する側を指すやりとりは null を返す', () => {
    const figure = {
      ...quriFigureExamples.sequence,
      messages: [{ from: 0, to: 9, label: '質問を送る' }],
    }
    expect(parseQuriFigure(json(figure))).toBeNull()
  })

  it('存在しないブロックを指す横の流れは null を返す', () => {
    const figure = { ...quriFigureExamples.layers, skips: [{ from: 0, to: 6, label: '残差' }] }
    expect(parseQuriFigure(json(figure))).toBeNull()
  })

  it('存在しない手順を指すくり返しは null を返す', () => {
    const figure = { ...quriFigureExamples.steps, repeat: { from: 1, to: 4 } }
    expect(parseQuriFigure(json(figure))).toBeNull()
  })

  it('存在しないマスを指す強調は null を返す', () => {
    const figure = { ...quriFigureExamples.grid, highlight: [[3, 0]] }
    expect(parseQuriFigure(json(figure))).toBeNull()
  })

  it('存在しないニューロンを指す止めたニューロンは null を返す', () => {
    const [first, second] = quriFigureExamples.network.panels
    const figure = {
      ...quriFigureExamples.network,
      panels: [{ ...first, dropped: [[1, 6]] }, second],
    }
    expect(parseQuriFigure(json(figure))).toBeNull()
  })
})
