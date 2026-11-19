/** 図の描画で共通に使う、目盛り・数の表示・文字の幅の計算。 */

/** 図を描く最小の幅。これより狭い場所では、図を縮めて表示する。 */
export const MIN_FIGURE_WIDTH = 300

/** 目盛りの数の上限。範囲がとても狭いときや大きいときにも、計算を必ず止めるため。 */
const MAX_TICKS = 20

/** 1, 2, 2.5, 5 の 10 のべき乗倍で、count 個前後の切りのよい目盛りを返す。 */
export function niceTicks(low: number, high: number, count = 5): number[] {
  const span = high - low
  if (!Number.isFinite(span) || span <= 0) return []
  const magnitude = 10 ** Math.floor(Math.log10(span / count))
  const step =
    [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => span / s <= count) ?? 10 * magnitude
  // 足し算をくり返すと、値に比べて step が小さいときに進まなくなるので、何番目かから求める
  const first = Math.ceil(low / step - 1e-9)
  const ticks: number[] = []
  for (let k = 0; k < MAX_TICKS; k++) {
    const value = (first + k) * step
    if (value > high + step * 1e-9) break
    ticks.push(Number(value.toPrecision(12)))
  }
  return ticks
}

/** 10 のべき乗の目盛り（対数の軸用）。範囲に 0 以下を含むときは目盛りを返さない。 */
export function logTicks(low: number, high: number): number[] {
  if (!(low > 0) || !Number.isFinite(high)) return []
  const first = Math.round(Math.log10(low))
  const last = Math.round(Math.log10(high))
  return Array.from({ length: Math.min(last - first + 1, MAX_TICKS) }, (_, k) => 10 ** (first + k))
}

/**
 * 範囲が潰れているとき（すべての値が同じ、または値に比べて差がとても小さいとき）に広げる。
 * 潰れたまま描くと、位置の計算が 0 で割ることになる。
 */
export function ensureSpan(low: number, high: number): [number, number] {
  const scale = Math.max(Math.abs(low), Math.abs(high))
  if (high - low > scale * 1e-9) return [low, high]
  const pad = scale * 0.1 || 1
  return [low - pad, high + pad]
}

/**
 * 対数の軸の範囲。10 のべき乗まで広げる。値が 1 つの 10 のべき乗だけだと上下が同じになり、
 * 位置の計算が 0 で割ることになるので、上を 1 桁広げる。
 */
export function logRange(low: number, high: number): [number, number] {
  const lo = 10 ** Math.floor(Math.log10(low))
  const hi = 10 ** Math.ceil(Math.log10(high))
  return [lo, hi > lo ? hi : lo * 10]
}

export function formatNumber(value: number): string {
  return Math.abs(value) >= 10000
    ? value.toLocaleString('en-US')
    : String(Number(value.toPrecision(4)))
}

/** 描画の前に文字の幅を見積もる。全角は 1 文字、半角は 0.58 文字の幅とする。 */
export function textWidth(text: string, fontSize = 12): number {
  return [...text].reduce(
    (width, char) => width + ((char.codePointAt(0) ?? 0) > 255 ? 1 : 0.58) * fontSize,
    0
  )
}

const BREAK_AFTER = '、。 ・＋+）),'

/** 幅に収まるように折り返す。区切りの文字があれば、そこで折る。 */
export function wrapText(text: string, maxWidth: number, fontSize = 12): string[] {
  const lines: string[] = []
  let line = ''
  let lastBreak = -1
  for (const char of text) {
    line += char
    if (BREAK_AFTER.includes(char)) lastBreak = line.length
    if (textWidth(line, fontSize) > maxWidth && line.length > 1) {
      const cut = lastBreak > 0 && lastBreak < line.length ? lastBreak : line.length - 1
      lines.push(line.slice(0, cut).trim())
      line = line.slice(cut)
      lastBreak = -1
    }
  }
  if (line.trim()) lines.push(line.trim())
  // 最後の行が 1 文字だけだと読みにくいので、前の行の最後の 1 文字を送る
  const last = lines.length - 1
  if (last > 0 && [...lines[last]].length === 1 && [...lines[last - 1]].length > 2) {
    const previous = [...lines[last - 1]]
    lines[last] = previous.pop() + lines[last]
    lines[last - 1] = previous.join('')
  }
  return lines
}
