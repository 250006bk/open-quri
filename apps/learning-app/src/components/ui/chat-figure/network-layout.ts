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

/** 層 j の i 番目から、層 j + 1 の o 番目へ線を引くかを、つなぎ方から決める。 */
export function connection(
  panel: Panel,
  layer: number,
  i: number,
  o: number
): { draw: boolean; offset: number } {
  const from = panel.layers[layer]
  const to = panel.layers[layer + 1]
  if (panel.connect === 'full') return { draw: true, offset: 0 }
  const kernel = panel.kernel ?? DEFAULT_KERNEL
  // same: 入力と出力が同じ数（端を埋める畳み込み）、valid: 出力 = 入力 − 幅 + 1（端を埋めない畳み込み）
  const same = from === to
  const valid = to === from - kernel + 1
  if (same || valid) {
    const offset = valid ? i - o : i - o + Math.floor(kernel / 2)
    return { draw: offset >= 0 && offset < kernel, offset }
  }
  // 数が合わないときは、位置の近いものどうしをつなぐ
  const distance = Math.abs(i / Math.max(from - 1, 1) - o / Math.max(to - 1, 1))
  return { draw: distance <= kernel / 2 / Math.max(from - 1, 1), offset: 0 }
}

/** 実際に引く線の本数。図の下に添え、全結合と局所のつなぎ方の差を数で見せる。 */
export function countConnections(panel: Panel): number {
  const dropped = new Set((panel.dropped ?? []).map(([l, n]) => `${l},${n}`))
  let count = 0
  for (let j = 0; j < panel.layers.length - 1; j++) {
    for (let o = 0; o < panel.layers[j + 1]; o++) {
      for (let i = 0; i < panel.layers[j]; i++) {
        if (dropped.has(`${j},${i}`) || dropped.has(`${j + 1},${o}`)) continue
        if (connection(panel, j, i, o).draw) count++
      }
    }
  }
  return count
}
