import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ChatFigure } from './chat-figure'
import { quriFigureExamples } from './chat-figure.fixtures'

const SVG_KINDS = [
  'function_plot',
  'vectors',
  'bars',
  'network',
  'layers',
  'tree',
  'scatter',
  'sequence',
] as const

describe('ChatFigure', () => {
  it.each(Object.entries(quriFigureExamples))('%s の図に題と図の説明を表示する', (_, figure) => {
    render(<ChatFigure figure={figure} />)
    const element = screen.getByRole('figure')
    expect(within(element).getByText(figure.title!)).toBeInTheDocument()
    expect(within(element).getByText(figure.caption)).toBeInTheDocument()
  })

  it.each(SVG_KINDS)('%s の図は、図の説明を名前に持つ画像として読み上げる', (kind) => {
    const figure = quriFigureExamples[kind]
    render(<ChatFigure figure={figure} />)
    expect(screen.getByRole('img', { name: figure.caption })).toBeInTheDocument()
  })

  it('手順は番号付きのリストとして、書かれた順に表示する', () => {
    render(<ChatFigure figure={quriFigureExamples.steps} />)
    const items = within(screen.getByRole('list')).getAllByRole('listitem')
    expect(items.map((item) => item.querySelector('[data-step-title]')?.textContent)).toEqual([
      '初期化',
      '割り当て',
      '中心の更新',
      '収束の確認',
    ])
  })

  it('手順のくり返しの範囲に、くり返しの説明を添える', () => {
    const figure = {
      ...quriFigureExamples.steps,
      repeat: { from: 1, to: 3, label: '変わらなくなるまでくり返す' },
    }
    render(<ChatFigure figure={figure} />)
    expect(screen.getByText('変わらなくなるまでくり返す')).toBeInTheDocument()
  })

  it('ブロックの並びで重ねる範囲に、重ねる回数を添える', () => {
    const figure = { ...quriFigureExamples.layers, repeat: { from: 1, to: 4, label: '× 6' } }
    render(<ChatFigure figure={figure} />)
    expect(screen.getByText('× 6')).toBeInTheDocument()
  })

  it('マス目は表として表示し、強調したマスを強調する', () => {
    render(<ChatFigure figure={quriFigureExamples.grid} />)
    const table = screen.getByRole('table')
    const emphasized = within(table)
      .getAllByRole('cell')
      .filter((cell) => cell.dataset.highlight === 'true')
      .map((cell) => cell.textContent)
    expect(emphasized).toEqual(['0.30', '0.50'])
  })

  it('変形の前と後のマス目は、表を並べて表示する', () => {
    render(<ChatFigure figure={quriFigureExamples.grid_before_after} />)
    expect(screen.getAllByRole('table')).toHaveLength(2)
    expect(screen.getByText('元の表')).toBeInTheDocument()
    expect(screen.getByText('部署ごとの平均')).toBeInTheDocument()
  })

  it('ネットワークは、つなぎ方から線の本数を数えて表示する', () => {
    render(<ChatFigure figure={quriFigureExamples.network} />)
    // 幅 3 の畳み込み（6 → 6、端を埋める）は 16 本、全結合（6 → 6）は 36 本
    expect(screen.getByText('線 16 本')).toBeInTheDocument()
    expect(screen.getByText('線 36 本')).toBeInTheDocument()
    expect(screen.getByText('同じ色の線は同じ重み（重みの共有）')).toBeInTheDocument()
  })

  it('ベクトルは、縦横の目盛りが同じ縮尺であることを添える', () => {
    render(<ChatFigure figure={quriFigureExamples.vectors} />)
    expect(screen.getByText('縦と横の目盛りは同じ縮尺')).toBeInTheDocument()
  })

  it('対数の棒グラフは、縦の目盛りが対数であることを添える', () => {
    const figure = {
      ...quriFigureExamples.bars,
      y: { label: 'パラメータ数', log: true },
      items: [
        { label: '全結合層', value: 307300, emphasis: true },
        { label: '畳み込み層', value: 448 },
      ],
    }
    render(<ChatFigure figure={figure} />)
    expect(screen.getByText('縦の目盛りは対数（1 目盛りで 10 倍）')).toBeInTheDocument()
  })

  it.each(SVG_KINDS)('%s の図は、アラビア語の回答の中でも左から右の向きで描く', (kind) => {
    render(<ChatFigure figure={quriFigureExamples[kind]} />)
    expect(screen.getByRole('img')).toHaveAttribute('direction', 'ltr')
  })

  it('棒グラフは、負の値の棒も 0 から下向きに描く', () => {
    const figure = {
      ...quriFigureExamples.bars,
      items: [
        { label: '損失', value: -3 },
        { label: '利益', value: 5 },
      ],
    }
    render(<ChatFigure figure={figure} />)
    const heights = [...screen.getByRole('img').querySelectorAll('rect')].map((rect) =>
      Number(rect.getAttribute('height'))
    )
    expect(heights).toHaveLength(2)
    expect(heights.every((height) => Number.isFinite(height) && height > 0)).toBe(true)
  })

  it('棒グラフは、値がすべて 0 でも座標が数になる', () => {
    const figure = {
      ...quriFigureExamples.bars,
      items: [
        { label: 'A', value: 0 },
        { label: 'B', value: 0 },
      ],
    }
    const { container } = render(<ChatFigure figure={figure} />)
    expect(container.innerHTML).not.toContain('NaN')
  })

  it('関数のグラフは、値が跳ぶところで線を切る', () => {
    const figure = {
      kind: 'function_plot' as const,
      caption: '1/x は x = 0 で定義されない。',
      x: { min: -2, max: 2 },
      series: [{ label: '1/x', expr: '1/x' }],
    }
    render(<ChatFigure figure={figure} />)
    const path = screen.getByRole('img').querySelector('path')
    expect(path?.getAttribute('d')?.match(/M/g)).toHaveLength(2)
  })
})
