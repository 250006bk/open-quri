import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { QuriFigureFunctionPlot } from '@quri/contracts/figure'
import { ChatFigure } from './chat-figure'
import { quriFigureExamples } from './chat-figure.fixtures'

import { FigureBars } from './figure-bars'
import { FigureTree } from './figure-tree'
import { MIN_FIGURE_WIDTH } from './layout'

const SVG_KINDS = [
  'function_plot',
  'vectors',
  'bars',
  'neural_network',
  'stack',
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

  it('幅を指定したときは、置き場所の幅を測らずにその幅で描く', () => {
    const figure = quriFigureExamples.bars
    render(<ChatFigure figure={figure} width={680} />)
    expect(screen.getByRole('img', { name: figure.caption }).getAttribute('viewBox')).toMatch(
      /^0 0 680 /
    )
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
    const figure = { ...quriFigureExamples.stack, repeat: { from: 1, to: 4, label: '× 6' } }
    render(<ChatFigure figure={figure} />)
    expect(screen.getByText('× 6')).toBeInTheDocument()
  })

  describe('縦に積む図の向き', () => {
    const textY = (label: string) => Number(screen.getByText(label).getAttribute('y'))

    it('向きを省略すると、最初の箱を一番下に描く', () => {
      render(<ChatFigure figure={quriFigureExamples.stack} />)
      expect(textY('入力')).toBeGreaterThan(textY('出力'))
    })

    it('direction が down のときは、最初の箱を一番上に描く', () => {
      render(<ChatFigure figure={quriFigureExamples.stack_down} />)
      expect(textY('受付')).toBeLessThan(textY('完了'))
    })
  })

  describe('棒の名前', () => {
    const encoders = {
      ...quriFigureExamples.bars,
      items: Array.from({ length: 12 }, (_, i) => ({
        label: `Transformerエンコーダー${i + 1}`,
        // 数値は棒の間隔に収まる短さにして、名前だけで番号が振られることを確かめる
        value: i % 3,
      })),
    }

    it('棒の幅で 2 行に収まらないときは、棒に番号を振り、名前を番号と並べて図の下に出す', () => {
      render(<FigureBars figure={encoders} width={MIN_FIGURE_WIDTH} />)
      const names = within(screen.getByRole('list')).getAllByRole('listitem')
      expect(names.map((item) => item.textContent)).toEqual(
        encoders.items.map((item) => item.label)
      )
      expect(screen.getByText('12', { selector: 'text' })).toBeInTheDocument()
    })

    it('数値が棒の間隔に収まらないときは、棒の上には書かず、名前と並べて図の下に出す', () => {
      render(<FigureBars figure={quriFigureExamples.bars_close_values} width={MIN_FIGURE_WIDTH} />)
      const names = within(screen.getByRole('list')).getAllByRole('listitem')
      expect(names.map((item) => item.textContent)).toEqual(
        quriFigureExamples.bars_close_values.items.map((item) => `${item.label}1000`)
      )
      // 縦軸の目盛りにも 1000 はあるので、棒の上に中央ぞろえで書く数値だけを見る
      expect(
        screen.queryByText('1000', { selector: 'text[text-anchor="middle"]' })
      ).not.toBeInTheDocument()
      expect(screen.getByText('12', { selector: 'text' })).toBeInTheDocument()
    })

    it('2 行に収まるときは、名前を棒の下に書き、図の下には並べない', () => {
      render(<FigureBars figure={quriFigureExamples.bars} width={MIN_FIGURE_WIDTH} />)
      expect(screen.getByText('FP32')).toBeInTheDocument()
      expect(screen.queryByRole('list')).not.toBeInTheDocument()
    })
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

  it('ネットワークは、線の本数と、重みを共有するパネルの注記を表示する', () => {
    render(<ChatFigure figure={quriFigureExamples.neural_network} />)
    // 幅 3 の畳み込み（6 → 6、端を埋める）は 16 本、全結合（6 → 6）は 36 本
    expect(screen.getByText('線 16 本')).toBeInTheDocument()
    expect(screen.getByText('線 36 本')).toBeInTheDocument()
    // 全結合のパネルの線は 1 色なので、注記は重みを共有するパネルに限る
    expect(
      screen.getByText('「畳み込み層：局所接続＋重み共有」では、同じ色の線は同じ重み（重みの共有）')
    ).toBeInTheDocument()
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

  it.each([
    ['縦の範囲に比べて急な直線', { y: { min: -0.01, max: 0.01 } }, 'x'],
    // 山の前後で計算した点より、間の値のほうが高い
    ['山のある曲線', {}, 'sin(4*x)'],
  ])('関数のグラフは、%sも、跳びと区別して描く', (_, axes, expr) => {
    const figure = {
      kind: 'function_plot' as const,
      caption: '途切れない線。',
      x: { min: -2, max: 2 },
      ...axes,
      series: [{ label: 'y', expr }],
    }
    render(<ChatFigure figure={figure} />)
    const path = screen.getByRole('img').querySelector('path')
    expect(path?.getAttribute('d')?.match(/M/g)).toHaveLength(1)
  })

  describe('関数のグラフの縦軸', () => {
    const yTicksOf = (figure: Omit<QuriFigureFunctionPlot, 'kind' | 'caption'>) => {
      render(<ChatFigure figure={{ kind: 'function_plot', caption: '式の線。', ...figure }} />)
      const ticks = [...screen.getByRole('img').querySelectorAll('text[text-anchor="end"]')].map(
        (text) => Number(text.textContent!.replaceAll(',', ''))
      )
      // 目盛りが無いと、最大値や最小値の比べ方しだいで何でも通ってしまう
      expect(ticks.length).toBeGreaterThan(1)
      return ticks
    }
    const line = (expr: string) => ({ label: expr, expr })

    it('1/x と tan(x) を重ねても、発散する点の近くの大きな値で広げない', () => {
      const ticks = yTicksOf({ x: { min: -3.2, max: 3.2 }, series: [line('1/x'), line('tan(x)')] })
      expect(Math.max(...ticks.map(Math.abs))).toBeLessThanOrEqual(20)
    })

    it('y の最小値だけを指定しても、軸を逆向きにしない', () => {
      const ticks = yTicksOf({ x: { min: -3.2, max: 3.2 }, y: { min: 10 }, series: [line('1/x')] })
      expect(Math.min(...ticks)).toBeGreaterThanOrEqual(10)
      expect(Math.max(...ticks)).toBeGreaterThan(10)
    })

    it('y の最小値だけを指定し、線がすべてそれより下にあるときは、指定を使わず線から範囲を決める', () => {
      const ticks = yTicksOf({ x: { min: 0, max: 1 }, y: { min: 10 }, series: [line('x')] })
      expect(Math.min(...ticks)).toBeLessThanOrEqual(0)
      expect(Math.max(...ticks)).toBeGreaterThanOrEqual(1)
    })
  })

  it('関数のグラフは、凡例の線の種類を本体の線と同じにする', () => {
    const figure = {
      kind: 'function_plot' as const,
      caption: '3 本の線。',
      x: { min: 0, max: 1 },
      series: [
        { label: 'a', expr: 'x', emphasis: true },
        { label: 'b', expr: '2*x' },
        { label: 'c', expr: '3*x' },
      ],
    }
    const { container } = render(<ChatFigure figure={figure} />)
    const plotted = [...screen.getByRole('img').querySelectorAll('path[d^="M"]')].map((p) =>
      p.getAttribute('stroke-dasharray')
    )
    const legend = [...container.querySelectorAll('li line')].map((l) =>
      l.getAttribute('stroke-dasharray')
    )
    expect(new Set(legend)).toEqual(new Set(plotted))
    expect(new Set(legend).size).toBe(3)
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

  it('関数のグラフのデータの線は、縦の範囲いっぱいに変わる 2 点も切らずに結ぶ', () => {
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
    const path = screen.getByRole('img').querySelector('path[d^="M"]')
    const y = Number(path?.getAttribute('d')?.match(/^M[\d.]+,(-?[\d.]+)/)?.[1])
    const top = Math.min(
      ...[...container.querySelectorAll('line')].map((l) => Number(l.getAttribute('y1')))
    )
    expect(y).toBeLessThan(top)
    expect(path?.closest('[clip-path]')).not.toBeNull()
  })

  it('関数のグラフの対数の軸は、指定した範囲を 10 のべき乗まで広げない', () => {
    const { container } = render(
      <ChatFigure
        figure={dataPlot(
          [
            [0, 3],
            [1, 9],
          ],
          { min: 2, max: 8, log: true }
        )}
      />
    )
    const path = screen.getByRole('img').querySelector('path[d^="M"]')
    const ys = [...(path?.getAttribute('d') ?? '').matchAll(/[ML][\d.]+,(-?[\d.]+)/g)].map((m) =>
      Number(m[1])
    )
    const top = Math.min(
      ...[...container.querySelectorAll('line')].map((l) => Number(l.getAttribute('y1')))
    )
    // 9 は指定した上端 8 より上なので、描く範囲の外に出る
    expect(ys[1]).toBeLessThan(top)
  })

  it('変形の前と後の表は、右から左へ書く回答の中でも、矢印の向きに左から右へ並べる', () => {
    render(<ChatFigure figure={quriFigureExamples.grid_before_after} />)
    const [before, after] = screen.getAllByRole('table')
    // 表そのものも dir="ltr" なので、表の外側で一番近い dir="ltr" の要素を、表を並べる枠とみなす
    const row = before.parentElement?.closest('[dir="ltr"]')
    expect(row?.contains(after)).toBe(true)
  })

  it('やりとりで自分に返す返事も、点線で描く', () => {
    const figure = {
      kind: 'sequence' as const,
      caption: '自分への返事。',
      actors: ['A', 'B'],
      messages: [{ from: 1, to: 1, label: '返す', reply: true }],
    }
    render(<ChatFigure figure={figure} />)
    const loop = screen.getByRole('img').querySelector('path[marker-end]')
    expect(loop).toHaveAttribute('stroke-dasharray')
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
      // 根・子 6 個・孫 3 個の 10 個の箱が描かれていること
      expect(container.querySelectorAll('rect')).toHaveLength(10)
      for (const rect of container.querySelectorAll('rect')) {
        const x = Number(rect.getAttribute('x'))
        const w = Number(rect.getAttribute('width'))
        expect(w).toBeGreaterThan(0)
        expect(x).toBeGreaterThanOrEqual(0)
        expect(x + w).toBeLessThanOrEqual(width)
      }
    })
  })
})
