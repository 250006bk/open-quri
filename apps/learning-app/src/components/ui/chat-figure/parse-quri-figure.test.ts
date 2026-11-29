import { afterEach, describe, expect, it, vi } from 'vitest'
import figureCases from '@quri/contracts/figure-cases'
import { quriFigureExamples } from './chat-figure.fixtures'
import { parseQuriFigure } from './parse-quri-figure'
import { validateQuriFigure } from './validate-quri-figure'

const json = (value: unknown) => JSON.stringify(value)
const { function_plot: functionPlot } = quriFigureExamples

/** 深さ depth、各節の子が width 個の木の根を作る。 */
function treeRoot(depth: number, width: number): object {
  if (depth === 1) return { label: '葉' }
  return { label: '節', children: Array.from({ length: width }, () => treeRoot(depth - 1, width)) }
}

describe('parseQuriFigure', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('図を出さないときのログ', () => {
    it('JSON として読めないとき（書きかけを含む）は残さない', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      expect(parseQuriFigure('{"kind": "steps",')).toBeNull()
      expect(warn).not.toHaveBeenCalled()
    })

    it.each([
      ['図の形式に合わない', json({ ...quriFigureExamples.bars, color: '#ff0000' }), 'bars'],
      [
        '描けない',
        json({ ...functionPlot, series: [{ label: '線', expr: 'alert(1)' }] }),
        'function_plot',
      ],
    ])('JSON は読めたのに%sときは、種類を残す', (reason, code, kind) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      expect(parseQuriFigure(code)).toBeNull()
      expect(warn).toHaveBeenCalledWith(`[quri-figure] ${reason}ため、図を出しません: kind=${kind}`)
    })

    it('描ける図では残さない', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      expect(parseQuriFigure(json(quriFigureExamples.bars))).not.toBeNull()
      expect(warn).not.toHaveBeenCalled()
    })
  })

  // chat-core の figure_validation.py のテストも同じ例を読み、描けるかの判定がそろうことを確かめる
  describe('chat-core と共有する例', () => {
    const named = (cases: typeof figureCases.drawable) =>
      cases.map(({ name, figure }) => [name, figure] as const)

    it('例はすべて図の形式に合い、描けるかだけで判定が分かれる', () => {
      const cases = [
        ...figureCases.drawable,
        ...figureCases.not_drawable,
        ...figureCases.not_drawable_in_learning_app_only,
      ]
      expect(
        cases.filter(({ figure }) => !validateQuriFigure(figure)).map(({ name }) => name)
      ).toEqual([])
    })

    it.each(named(figureCases.drawable))('%s は読み取る', (_, figure) => {
      expect(parseQuriFigure(json(figure))).toEqual(figure)
    })

    it.each(named([...figureCases.not_drawable, ...figureCases.not_drawable_in_learning_app_only]))(
      '%s は null を返す',
      (_, figure) => {
        expect(parseQuriFigure(json(figure))).toBeNull()
      }
    )
  })

  it.each(Object.entries(quriFigureExamples))(
    'モデルが書いた %s の図の形式を読み取れる',
    (_, figure) => {
      expect(parseQuriFigure(json(figure))).toEqual(figure)
    }
  )

  describe('形式に合わないものは null を返す', () => {
    it.each([
      ['JSON として読めない', '{"kind": "steps",'],
      ['決めていない種類', json({ kind: 'pie', caption: '円グラフ' })],
      ['決めていない項目（色の値）', json({ ...quriFigureExamples.bars, color: '#ff0000' })],
      ['ネットワークの kernel が 4 より大きい', json(withKernel(5))],
      ['全結合なのに重みの共有を指定する', json(withFullPanel({ shared: true }))],
      ['全結合なのに局所接続の幅を指定する', json(withFullPanel({ kernel: 2 }))],
    ])('%s', (_, code) => {
      expect(parseQuriFigure(code)).toBeNull()
    })

    it.each([
      ['ベクトルの先', json(quriFigureExamples.vectors).replace('"to":[1,1]', '"to":[1,1e400]')],
      ['棒の値', json(quriFigureExamples.bars).replace('"value":28', '"value":1e400')],
      ['軸の範囲', json(functionPlot).replace(/"max":[^,}]+/, '"max":1e400')],
    ])('%sに、JSON で無限大になる値（1e400）がある', (_, code) => {
      // スキーマの number は Infinity も通すので、描く位置の計算が壊れる前に外す
      expect(code).toContain('1e400')
      expect(parseQuriFigure(code)).toBeNull()
    })

    it('図の説明（caption）がない', () => {
      const figure: Record<string, unknown> = { ...quriFigureExamples.steps }
      delete figure.caption
      expect(parseQuriFigure(json(figure))).toBeNull()
    })
  })

  describe('関数のグラフ', () => {
    it('式の線があるのに x の範囲がないときは null を返す', () => {
      expect(parseQuriFigure(json({ ...functionPlot, x: { label: '時間' } }))).toBeNull()
    })

    it('計算器で読めない式があるときは null を返す', () => {
      const figure = { ...functionPlot, series: [{ label: '線', expr: 'alert(1)' }] }
      expect(parseQuriFigure(json(figure))).toBeNull()
    })

    it('線が 1 本もないときは null を返す', () => {
      const figure: Record<string, unknown> = { ...functionPlot }
      delete figure.series
      expect(parseQuriFigure(json(figure))).toBeNull()
    })

    it('式の線とデータの線が合わせて 4 本を超えるときは null を返す', () => {
      const line = {
        label: '線',
        points: [
          [1, 1],
          [2, 2],
        ],
      }
      const figure = { ...functionPlot, data: [line, line] }
      expect(parseQuriFigure(json(figure))).toBeNull()
    })

    it('描ける点が 1 つもない式の線があるときは null を返す', () => {
      const figure = {
        ...functionPlot,
        x: { min: -2, max: -1 },
        series: [{ label: '平方根', expr: 'sqrt(x)' }],
      }
      expect(parseQuriFigure(json(figure))).toBeNull()
    })

    it.each([
      ['x の最小値が 0', { x: { min: 0, max: 100, log: true } }],
      ['y の最小値が 0', { y: { min: 0, log: true } }],
    ])('対数の軸で%sのときは null を返す', (_, axes) => {
      expect(parseQuriFigure(json({ ...functionPlot, ...axes }))).toBeNull()
    })

    it.each([
      [
        'x',
        { x: { log: true } },
        [
          [0, 2.3],
          [10, 0.5],
        ],
      ],
      [
        'y',
        { y: { log: true } },
        [
          [1, 0],
          [10, 0.5],
        ],
      ],
    ])('対数の %s 軸に 0 以下のデータの点があるときは null を返す', (_, axes, points) => {
      const figure = {
        kind: 'function_plot',
        caption: '学習曲線',
        ...axes,
        data: [{ label: '損失', points }],
      }
      expect(parseQuriFigure(json(figure))).toBeNull()
    })

    it.each([
      ['x 軸の範囲が逆向きの', { x: { min: 10, max: 0 } }],
      ['y 軸の範囲が逆向きの', { y: { min: 10, max: 0 } }],
      ['y 軸の最小と最大が同じ', { y: { min: 1, max: 1 } }],
    ])('データの線の図で、%sときは null を返す', (_, axes) => {
      const figure = {
        kind: 'function_plot',
        caption: '値',
        ...axes,
        data: [
          {
            label: '値',
            points: [
              [0, 3],
              [1, 5],
            ],
          },
        ],
      }
      expect(parseQuriFigure(json(figure))).toBeNull()
    })

    it.each([
      ['0 以下の補助線があるときは null を返す', -1, false],
      ['x = 0 の補助線があるときは null を返す', 0, false],
      ['0 より大きい補助線は読み取る', 10, true],
    ])('対数の x 軸で、%s', (_, x, readable) => {
      const figure = {
        ...functionPlot,
        x: { min: 1, max: 100, log: true },
        marks: [{ x, label: '基準' }],
      }
      expect(parseQuriFigure(json(figure)) !== null).toBe(readable)
    })

    it('とても大きな値のデータも、式の発散と区別して読み取る', () => {
      // GPT-4 級のパラメータ数は 1e12 を超える
      const figure = {
        kind: 'function_plot',
        caption: 'パラメータ数',
        y: { log: true },
        data: [
          {
            label: '数',
            points: [
              [2020, 1.75e11],
              [2023, 1.8e12],
            ],
          },
        ],
      }
      expect(parseQuriFigure(json(figure))).toEqual(figure)
    })

    it('JSON で無限大になる値（1e400）のデータの点があるときは null を返す', () => {
      // JSON.stringify では書けない値なので、モデルが書いたままの文字列で渡す
      const code =
        '{"kind": "function_plot", "caption": "値", "data": [{"label": "値", "points": [[0, 1], [1, 1e400]]}]}'
      expect(parseQuriFigure(code)).toBeNull()
    })

    it('学習曲線のようなデータの線だけの図は、x の範囲がなくても読み取れる', () => {
      const figure = {
        kind: 'function_plot',
        caption: '損失はエポックとともに下がる。',
        x: { label: 'エポック', log: true },
        y: { label: '損失' },
        data: [
          {
            label: '訓練',
            points: [
              [1, 2.3],
              [10, 1.2],
              [100, 0.5],
            ],
          },
        ],
      }
      expect(parseQuriFigure(json(figure))).toEqual(figure)
    })
  })

  describe('対数の棒グラフ', () => {
    it('0 以下の値があるときは null を返す', () => {
      const figure = {
        ...quriFigureExamples.bars,
        y: { label: '個数', log: true },
        items: [
          { label: 'A', value: 0 },
          { label: 'B', value: 10 },
        ],
      }
      expect(parseQuriFigure(json(figure))).toBeNull()
    })
  })

  describe('木', () => {
    it('深さが 4 段を超えるときは null を返す', () => {
      const figure = { ...quriFigureExamples.tree, root: treeRoot(5, 1) }
      expect(parseQuriFigure(json(figure))).toBeNull()
    })

    it('葉が 8 個を超えるときは null を返す', () => {
      const figure = { ...quriFigureExamples.tree, root: treeRoot(3, 3) }
      expect(parseQuriFigure(json(figure))).toBeNull()
    })

    it('検証で呼び出しが尽きるほど深いときも、例外を投げずに null を返す', () => {
      // 600 段は JSON の読み取りを通り、スキーマの検証で呼び出しが尽きる深さ。文字列で直接組み立てる
      const depth = 600
      const root = `${'{"label":"節","children":['.repeat(depth)}{"label":"葉"}${']}'.repeat(depth)}`
      const code = json({ ...quriFigureExamples.tree, root: 'ROOT' }).replace('"ROOT"', root)
      expect(parseQuriFigure(code)).toBeNull()
    })
  })

  describe('存在しない要素を指す番号は null を返す', () => {
    it.each([
      [
        'やりとりの相手',
        { ...quriFigureExamples.sequence, messages: [{ from: 0, to: 9, label: '質問を送る' }] },
      ],
      ['横の流れ', { ...quriFigureExamples.stack, skips: [{ from: 0, to: 6, label: '残差' }] }],
      ['くり返す手順', { ...quriFigureExamples.steps, repeat: { from: 1, to: 4 } }],
      ['重ねる層', { ...quriFigureExamples.stack, repeat: { from: 1, to: 6, label: '× 6' } }],
      [
        '強調するマス',
        {
          ...quriFigureExamples.grid,
          panels: [{ ...quriFigureExamples.grid.panels[0], highlight: [[3, 0]] }],
        },
      ],
      ['止めたニューロン', withDropped([[1, 6]])],
    ])('%s', (_, figure) => {
      expect(parseQuriFigure(json(figure))).toBeNull()
    })
  })

  describe('行や列や層の数と合わないものは null を返す', () => {
    it.each([
      ['行ごとにマスの数が違う', withGridPanel({ cells: [['1', '2', '3'], ['4', '5'], ['6']] })],
      ['列の見出しがマスの列より多い', withGridPanel({ col_labels: ['a', 'b', 'c', 'd'] })],
      ['行の見出しがマスの行より多い', withGridPanel({ row_labels: ['a', 'b', 'c', 'd'] })],
      ['層の名前が層より多い', withNeuralNetworkLabels(['入力', '中間', '出力'])],
      [
        '重みの共有を指定したのに、ニューロンの数が畳み込みとして合わず、共有する重みの位置が決まらない',
        withLocalPanel({ neurons: [5, 2], kernel: 3, shared: true }),
      ],
    ])('%s', (_, figure) => {
      expect(parseQuriFigure(json(figure))).toBeNull()
    })

    it.each([
      ['列の見出しがマスの列より少ない', withGridPanel({ col_labels: ['a', 'b'] })],
      ['層の名前が層より少ない', withNeuralNetworkLabels(['入力'])],
      [
        '重みを共有しない局所接続で、層のニューロンの数が畳み込みとして合わない',
        withLocalPanel({ neurons: [5, 2], kernel: 3, shared: false }),
      ],
    ])('%s ときも読み取る', (_, figure) => {
      expect(parseQuriFigure(json(figure))).toEqual(figure)
    })
  })
})

function withGridPanel(change: {
  cells?: string[][]
  col_labels?: string[]
  row_labels?: string[]
}) {
  const [panel] = quriFigureExamples.grid.panels
  return { ...quriFigureExamples.grid, panels: [{ ...panel, ...change }] }
}

function withNeuralNetworkLabels(layerLabels: string[]) {
  const [first, second] = quriFigureExamples.neural_network.panels
  return {
    ...quriFigureExamples.neural_network,
    panels: [{ ...first, layer_labels: layerLabels }, second],
  }
}

function withLocalPanel(change: { neurons: number[]; kernel: number; shared: boolean }) {
  const [first, second] = quriFigureExamples.neural_network.panels
  return { ...quriFigureExamples.neural_network, panels: [{ ...first, ...change }, second] }
}

function withKernel(kernel: number) {
  const [first, second] = quriFigureExamples.neural_network.panels
  return { ...quriFigureExamples.neural_network, panels: [{ ...first, kernel }, second] }
}

function withDropped(dropped: number[][]) {
  const [first, second] = quriFigureExamples.neural_network.panels
  return { ...quriFigureExamples.neural_network, panels: [{ ...first, dropped }, second] }
}

function withFullPanel(change: { shared?: boolean; kernel?: number }) {
  const [first, second] = quriFigureExamples.neural_network.panels
  return { ...quriFigureExamples.neural_network, panels: [first, { ...second, ...change }] }
}
