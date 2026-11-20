import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ChatFigure } from './chat-figure'
import { quriFigureExamples } from './chat-figure.fixtures'
import { FigureSequence } from './figure-sequence'
import { FigureTree } from './figure-tree'
import { MIN_FIGURE_WIDTH, textWidth } from './layout'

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

  it.each(SVG_KINDS)(
    '%s の図は、図の説明を名前に持つ画像として、アラビア語の回答の中でも左から右の向きで描く',
    (kind) => {
      const figure = quriFigureExamples[kind]
      render(<ChatFigure figure={figure} />)
      expect(screen.getByRole('img', { name: figure.caption })).toHaveAttribute('direction', 'ltr')
    }
  )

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

  it('棒グラフは、負の値の棒も 0 から下向きに描く', () => {
    const figure = {
      ...quriFigureExamples.bars,
      items: [
        { label: '損失', value: -3 },
        { label: '利益', value: 5 },
      ],
    }
    render(<ChatFigure figure={figure} />)
    const [loss, profit] = [...screen.getByRole('img').querySelectorAll('rect')].map((rect) => ({
      top: Number(rect.getAttribute('y')),
      bottom: Number(rect.getAttribute('y')) + Number(rect.getAttribute('height')),
    }))
    // 正の棒の下端と負の棒の上端が、どちらも 0 の線にそろう
    expect(loss.top).toBeCloseTo(profit.bottom)
    expect(loss.bottom).toBeGreaterThan(loss.top)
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
      // 計算する点が x = 0 にちょうど乗らない範囲にして、値の跳びで線を切ることを確かめる
      x: { min: -2, max: 2.1 },
      series: [{ label: '1/x', expr: '1/x' }],
    }
    render(<ChatFigure figure={figure} />)
    const path = screen.getByRole('img').querySelector('path')
    expect(path?.getAttribute('d')?.match(/M/g)).toHaveLength(2)
  })

  it('手順の名前の頭の番号は外し、小数で始まる名前はそのまま表示する', () => {
    const figure = {
      ...quriFigureExamples.steps,
      items: [{ label: '1. 初期化' }, { label: '0.5 を掛ける' }],
    }
    render(<ChatFigure figure={figure} />)
    const items = within(screen.getByRole('list')).getAllByRole('listitem')
    expect(items.map((item) => item.querySelector('[data-step-title]')?.textContent)).toEqual([
      '初期化',
      '0.5 を掛ける',
    ])
  })

  const dataPlot = (
    points: [number, number][],
    y: { min?: number; max?: number; log?: boolean }
  ) => ({
    kind: 'function_plot' as const,
    caption: 'データの線。',
    y,
    data: [{ label: '値', points }],
  })

  it('関数のグラフのデータの線は、値が大きく変わっても点を順に結ぶ', () => {
    render(
      <ChatFigure
        figure={dataPlot(
          [
            [0, 0],
            [1, 1],
          ],
          {}
        )}
      />
    )
    const path = screen.getByRole('img').querySelector('path[d^="M"]')
    expect(path?.getAttribute('d')).toMatch(/^M[\d.]+,[\d.]+L[\d.]+,[\d.]+$/)
  })

  it('関数のグラフで軸の範囲の外にある値は、別の値の位置に寄せず、描く範囲で切り取る', () => {
    const { container } = render(
      <ChatFigure
        figure={dataPlot(
          [
            [0, 2],
            [1, 2],
          ],
          { min: 0, max: 1 }
        )}
      />
    )
    const path = container.querySelector('path[d^="M"]')
    const y = Number(path?.getAttribute('d')?.match(/^M[\d.]+,(-?[\d.]+)/)?.[1])
    const top = Math.min(
      ...[...container.querySelectorAll('line')].map((l) => Number(l.getAttribute('y1')))
    )
    expect(y).toBeLessThan(top)
    expect(path?.closest('[clip-path]')).not.toBeNull()
  })

  it.each([
    [
      '関数のグラフ',
      dataPlot(
        [
          [1, 10],
          [2, 10],
        ],
        { log: true }
      ),
    ],
    [
      '棒グラフ',
      { ...quriFigureExamples.bars, y: { log: true }, items: [{ label: 'A', value: 10 }] },
    ],
  ])('%s は、対数の軸で値が 1 つだけでも座標が数になる', (_, figure) => {
    const { container } = render(<ChatFigure figure={figure} />)
    expect(container.innerHTML).not.toContain('NaN')
  })

  describe('幅の下限の画面', () => {
    const width = MIN_FIGURE_WIDTH
    const textSpan = (text: SVGTextElement) => {
      const x = Number(text.getAttribute('x'))
      const w = textWidth(text.textContent ?? '', Number(text.getAttribute('font-size') ?? 12))
      const anchor = text.getAttribute('text-anchor')
      const left = anchor === 'end' ? x - w : anchor === 'middle' ? x - w / 2 : x
      return { left, right: left + w }
    }

    it('入れ子の木は、子の多い箱の中でも、箱を図の幅に収める', () => {
      const leaf = (label: string) => ({ label })
      const figure = {
        ...quriFigureExamples.tree,
        style: 'nested' as const,
        root: {
          label: '機械学習',
          children: [
            { label: '教師あり', children: [leaf('回帰'), leaf('分類'), leaf('ランキング')] },
            leaf('教師なし'),
            leaf('強化学習'),
            leaf('半教師あり'),
            leaf('自己教師あり'),
            leaf('能動学習'),
          ],
        },
      }
      const { container } = render(<FigureTree figure={figure} width={width} />)
      for (const rect of container.querySelectorAll('rect')) {
        const x = Number(rect.getAttribute('x'))
        const w = Number(rect.getAttribute('width'))
        expect(w).toBeGreaterThan(0)
        expect(x).toBeGreaterThanOrEqual(0)
        expect(x + w).toBeLessThanOrEqual(width)
      }
    })

    it('やりとりは、右端の登場者が自分に送るメッセージも、図の幅に収める', () => {
      const figure = {
        kind: 'sequence' as const,
        caption: '右端のサーバーが自分で処理する。',
        actors: ['利用者', 'ブラウザ', 'API', 'キュー', 'サーバー'],
        messages: [
          { from: 0, to: 1, label: '送信' },
          { from: 4, to: 4, label: '結果を保存する' },
        ],
      }
      const { container } = render(<FigureSequence figure={figure} width={width} />)
      for (const text of container.querySelectorAll('text')) {
        const { left, right } = textSpan(text)
        expect(left).toBeGreaterThanOrEqual(0)
        expect(right).toBeLessThanOrEqual(width)
      }
    })
  })
})
