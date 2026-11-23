/** 図の色は learning-app の色の変数だけを使う。--chart-1 はダークで --accent と同じ青になるので使わない。 */

export const ACCENT = 'var(--accent)'
export const FOREGROUND = 'var(--foreground)'
export const MUTED = 'var(--muted-foreground)'
export const BORDER = 'var(--border)'
export const BACKGROUND = 'var(--background)'
/** 箱の地の色。 */
export const SURFACE = 'var(--secondary)'
/** 止めたニューロンの × の色。 */
export const DESTRUCTIVE = 'var(--destructive)'

/** 強調した箱の地の色。 */
export const SOFT_ACCENT = 'color-mix(in oklch, var(--accent) 12%, transparent)'

/** 主の流れとは別の線（残差、枝）の色。ライトでは文字のコントラストが足りないので線にだけ使う。 */
export const SECONDARY_LINE = 'var(--chart-5)'

/** 重みを共有する線の色。同じ重みの線を同じ色にするので、見分けられる 4 色に限る。 */
export const SHARED_WEIGHT_COLORS = [ACCENT, SECONDARY_LINE, 'var(--chart-2)', MUTED]

export const emphasisColor = (emphasis?: boolean) => (emphasis ? ACCENT : FOREGROUND)

/** 線の色。強調する線は --accent、それ以外は順にグラフ用の色の変数を使う。 */
const SERIES_COLORS = [ACCENT, 'var(--chart-2)', 'var(--chart-5)', 'var(--chart-4)']
/** 3 本目以降は色だけでは見分けにくいので、線の種類も変える。 */
const SERIES_DASHES = [undefined, undefined, '6 3', '2 3']

export type SeriesStyle = { color: string; dash?: string }

/** 線の色と線種。強調がある図では、強調した線だけに色を付ける。 */
export function seriesStyles(series: { emphasis?: boolean }[]): SeriesStyle[] {
  const anyEmphasis = series.some((s) => s.emphasis)
  let colorIndex = 0
  let mutedIndex = 0
  return series.map((s) => {
    if (s.emphasis || !anyEmphasis) {
      const index = colorIndex++ % SERIES_COLORS.length
      return { color: SERIES_COLORS[index], dash: SERIES_DASHES[index] }
    }
    return { color: MUTED, dash: ['5 4', '2 3', '8 3'][mutedIndex++ % 3] }
  })
}
