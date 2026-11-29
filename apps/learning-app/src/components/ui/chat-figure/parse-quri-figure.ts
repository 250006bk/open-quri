import type {
  QuriFigure,
  QuriFigureAxis,
  QuriFigureFunctionPlot,
  QuriFigureTreeNode,
} from '@quri/contracts/figure'
import { dataSegments, expressionRange, expressionSegments } from './function-plot-layout'
import { sharesWeights } from './neural-network-layout'
import { validateQuriFigure } from './validate-quri-figure'

/** 関数のグラフで、式の線とデータの線を合わせた本数の上限。 */
const MAX_LINES = 4
/** 木の深さと葉の数の上限。これを超えると、スマホの幅で箱が描けなくなる。 */
const MAX_TREE_DEPTH = 4
const MAX_TREE_LEAVES = 8

const inRange = (index: number, length: number) => index < length

/** くり返す範囲は、前から後ろの順で、要素の中に収まっていること。 */
const isRepeatInRange = (repeat: { from: number; to: number } | undefined, length: number) =>
  !repeat || (repeat.from <= repeat.to && inRange(repeat.to, length))

const isAxisInOrder = (axis: QuriFigureAxis | undefined) =>
  axis?.min === undefined || axis.max === undefined || axis.min < axis.max

function isDrawableFunctionPlot(figure: QuriFigureFunctionPlot): boolean {
  const series = figure.series ?? []
  const data = figure.data ?? []
  const lineCount = series.length + data.length
  if (lineCount > MAX_LINES) return false
  if (!isAxisInOrder(figure.x) || !isAxisInOrder(figure.y)) return false
  const logX = !!figure.x?.log
  const logY = !!figure.y?.log
  if (logX && (figure.marks ?? []).some((mark) => mark.x <= 0)) return false
  const range = expressionRange(figure.x)
  const seriesDrawable = series.every(
    (s) => range !== null && expressionSegments(s.expr, range, logX, logY).length > 0
  )
  // 対数の軸では 0 以下の点を描けない。描けない点を黙って落とすと本文と食い違うので、図ごと出さない
  const dataDrawable = data.every(
    (d) => dataSegments(d.points, logX, logY).flat().length === d.points.length
  )
  return seriesDrawable && dataDrawable
}

function treeShape(node: QuriFigureTreeNode): { depth: number; leaves: number } {
  const children = node.children ?? []
  if (children.length === 0) return { depth: 1, leaves: 1 }
  const shapes = children.map(treeShape)
  return {
    depth: 1 + Math.max(...shapes.map((s) => s.depth)),
    leaves: shapes.reduce((sum, s) => sum + s.leaves, 0),
  }
}

/** JSON Schema では書けない条件（番号の参照、行や列や層の数、共有する重みの位置、描ける点、木の大きさ）を満たすか。 */
function isDrawable(figure: QuriFigure): boolean {
  switch (figure.kind) {
    case 'function_plot':
      return isDrawableFunctionPlot(figure)
    case 'steps':
      return isRepeatInRange(figure.repeat, figure.items.length)
    case 'stack':
      return (
        isRepeatInRange(figure.repeat, figure.blocks.length) &&
        (figure.skips ?? []).every(
          (skip) =>
            inRange(skip.from, figure.blocks.length) && inRange(skip.to, figure.blocks.length)
        )
      )
    case 'sequence':
      return figure.messages.every(
        (message) =>
          inRange(message.from, figure.actors.length) && inRange(message.to, figure.actors.length)
      )
    case 'grid':
      return figure.panels.every((panel) => {
        const columns = panel.cells[0].length
        // 行ごとにマスの数が違うと、見出しと列がずれた表になる
        return (
          panel.cells.every((row) => row.length === columns) &&
          (panel.col_labels ?? []).length <= columns &&
          (panel.row_labels ?? []).length <= panel.cells.length &&
          (panel.highlight ?? []).every(
            ([row, col]) => inRange(row, panel.cells.length) && inRange(col, columns)
          )
        )
      })
    case 'neural_network':
      // 重みの共有を指定しても位置が決まらないと、共有を色で示せず本文の説明と食い違うので、図ごと出さない
      return figure.panels.every(
        (panel) =>
          (!panel.shared || sharesWeights(panel)) &&
          (panel.layer_labels ?? []).length <= panel.neurons.length &&
          (panel.dropped ?? []).every(
            ([layer, neuron]) =>
              inRange(layer, panel.neurons.length) && inRange(neuron, panel.neurons[layer])
          )
      )
    case 'tree': {
      const { depth, leaves } = treeShape(figure.root)
      return depth <= MAX_TREE_DEPTH && leaves <= MAX_TREE_LEAVES
    }
    case 'vectors':
    case 'bars':
    case 'scatter':
      return true
    default:
      return assertNever(figure)
  }
}

function assertNever(value: never): never {
  throw new Error(`図の種類の確かめ漏れ: ${JSON.stringify(value)}`)
}

/** JSON の 1e400 は Infinity になり、スキーマの number も通るので、読むときに外す。 */
function rejectInfinity(_: string, value: unknown): unknown {
  if (typeof value === 'number' && !Number.isFinite(value)) throw new RangeError('無限大の数')
  return value
}

/** JSON は読めたのに図を出さないことを残す。chat-core の見直しを通っても画面からだけ消えることがあるため。 */
function notDrawn(reason: string, data: unknown): null {
  const kind = (data as { kind?: unknown } | null)?.kind
  console.warn(`[quri-figure] ${reason}ため、図を出しません: kind=${String(kind)}`)
  return null
}

/** quri-figure コードブロックの中身を図の形式として読む。読めない・描けないときは null を返す。 */
export function parseQuriFigure(code: string): QuriFigure | null {
  let data: unknown
  try {
    data = JSON.parse(code, rejectInfinity)
  } catch {
    // ストリーミング中の書きかけもここに来るので、ログには残さない
    return null
  }
  try {
    if (!validateQuriFigure(data)) return notDrawn('図の形式に合わない', data)
  } catch {
    // とても深い木は、スキーマの検証で呼び出しが尽きて例外になる。描けない図と同じく外す
    return notDrawn('図の形式に合わない', data)
  }
  return isDrawable(data) ? data : notDrawn('描けない', data)
}
