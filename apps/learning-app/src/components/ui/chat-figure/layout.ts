/** 図の描画で共通に使う、目盛り・数の表示・文字の幅の計算。 */

/** 1, 2, 2.5, 5 の 10 のべき乗倍で、count 個前後の切りのよい目盛りを返す。 */
export function niceTicks(low: number, high: number, count = 5): number[] {
  const span = high - low || 1
  const magnitude = 10 ** Math.floor(Math.log10(span / count))
  const step =
    [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => span / s <= count) ?? 10 * magnitude
  const ticks: number[] = []
  for (let value = Math.ceil(low / step - 1e-9) * step; value <= high + 1e-9; value += step) {
    ticks.push(Number(value.toFixed(10)))
  }
  return ticks
}

/** 10 のべき乗の目盛り（対数の軸用）。 */
export function logTicks(low: number, high: number): number[] {
  const ticks: number[] = []
  for (
    let exponent = Math.round(Math.log10(low));
    exponent <= Math.round(Math.log10(high));
    exponent++
  ) {
    ticks.push(10 ** exponent)
  }
  return ticks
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

/**
 * 線の色。強調する線は --accent、それ以外は順にグラフ用の色の変数を使う。
 * --chart-1 はダークで --accent と同じ青になるため使わず、両方のモードで青から離れた色を選ぶ。
 */
export const SERIES_COLORS = ['var(--accent)', 'var(--chart-2)', 'var(--chart-5)', 'var(--chart-4)']

/** 主の流れとは別の線（残差などの横の流れ、枝の条件）に使う色。 */
export const SECONDARY_COLOR = 'var(--chart-5)'

export type SeriesStyle = { color: string; dash?: string }

/**
 * 強調がある図では強調した線だけに色を付け、ほかは補助の色と点線で描く。
 * 強調がない図では、すべての線に順に色を付ける。
 */
export function seriesStyles(series: { emphasis?: boolean }[]): SeriesStyle[] {
  const anyEmphasis = series.some((s) => s.emphasis)
  let colorIndex = 0
  let dashIndex = 0
  return series.map((s) =>
    s.emphasis || !anyEmphasis
      ? { color: SERIES_COLORS[colorIndex++ % SERIES_COLORS.length] }
      : { color: 'var(--muted-foreground)', dash: ['5 4', '2 3', '8 3'][dashIndex++ % 3] }
  )
}
