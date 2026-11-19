/** ネットワークの図で、どのニューロンどうしを線でつなぐかを決める。 */
import type { QuriFigureNetwork } from '@quri/contracts/figure'

type Panel = QuriFigureNetwork['panels'][number]

export const SHARED_COLORS = [
  'var(--accent)',
  'var(--chart-5)',
  'var(--chart-2)',
  'var(--muted-foreground)',
]
const DEFAULT_KERNEL = 3

/** 入力と出力が同じ数（端を埋める畳み込み）か、出力 = 入力 − 幅 + 1（端を埋めない畳み込み）か。 */
const isConvolution = (from: number, to: number, kernel: number) =>
  from === to || to === from - kernel + 1

/** 層 j の i 番目から、層 j + 1 の o 番目へ線を引くかを、つなぎ方から決める。 */
function connection(
  panel: Panel,
  layer: number,
  i: number,
  o: number
): { draw: boolean; offset: number } {
  const from = panel.neurons[layer]
  const to = panel.neurons[layer + 1]
  if (panel.connect === 'full') return { draw: true, offset: 0 }
  const kernel = panel.kernel ?? DEFAULT_KERNEL
  if (isConvolution(from, to, kernel)) {
    const valid = to === from - kernel + 1
    const offset = valid ? i - o : i - o + Math.floor(kernel / 2)
    return { draw: offset >= 0 && offset < kernel, offset }
  }
  // 数が合わないときは、位置の近いものどうしをつなぐ
  const distance = Math.abs(i / Math.max(from - 1, 1) - o / Math.max(to - 1, 1))
  return { draw: distance <= kernel / 2 / Math.max(from - 1, 1), offset: 0 }
}

/** 層 layer の番号 from から、次の層の番号 to へ引く線。offset は共有する重みの見分けに使う。 */
type Connection = { layer: number; from: number; to: number; offset: number }

/**
 * 局所接続で重みを共有するパネルか。共有する重みは色で見分けて描く。
 * 畳み込みとして重みの位置が決まらない層があると、違う重みの線まで同じ色になるので見分けない。
 */
export const sharesWeights = (panel: Panel) =>
  panel.connect === 'local' &&
  !!panel.shared &&
  panel.neurons
    .slice(0, -1)
    .every((from, layer) =>
      isConvolution(from, panel.neurons[layer + 1], panel.kernel ?? DEFAULT_KERNEL)
    )

export const neuronKey = (layer: number, index: number) => `${layer},${index}`

/** 止めたニューロンに触れる線を除いて、実際に引く線を並べる。 */
export function listConnections(panel: Panel): Connection[] {
  const dropped = new Set((panel.dropped ?? []).map(([l, n]) => neuronKey(l, n)))
  const isActive = (layer: number, index: number) => !dropped.has(neuronKey(layer, index))
  return panel.neurons.slice(0, -1).flatMap((size, layer) =>
    Array.from({ length: panel.neurons[layer + 1] }, (_, to) =>
      Array.from({ length: size }, (_, from) => ({ from, ...connection(panel, layer, from, to) }))
        .filter((c) => c.draw && isActive(layer, c.from) && isActive(layer + 1, to))
        .map(({ from, offset }) => ({ layer, from, to, offset }))
    ).flat()
  )
}
