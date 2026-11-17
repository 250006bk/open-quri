import type { QuriFigureBars } from '@quri/contracts/figure'
import { useTranslation } from '@/i18n/messages'
import { AxisFrame, YAxisGrid, type PlotArea } from './figure-axes'
import { ACCENT, MUTED } from './figure-colors'
import { FigureNote, FigureSvg } from './figure-parts'
import {
  ensureSpan,
  formatNumber,
  logTicks,
  MIN_FIGURE_WIDTH,
  niceTicks,
  textWidth,
  wrapText,
} from './layout'

const LABEL_FONT_SIZE = 11
const LABEL_LINE_HEIGHT = 13

/** 縦の範囲。普通の目盛りは 0 を必ず含め、負の値の棒は 0 から下へ描く。 */
function valueRange(values: number[], log: boolean): [number, number] {
  if (log) {
    return [
      10 ** Math.floor(Math.log10(Math.min(...values))),
      10 ** Math.ceil(Math.log10(Math.max(...values))),
    ]
  }
  const low = Math.min(0, ...values)
  const high = Math.max(0, ...values)
  const pad = (high - low) * 0.12
  return ensureSpan(low < 0 ? low - pad : low, high > 0 ? high + pad : high)
}

/** 棒グラフ。値の幅が広いときは、縦の目盛りを 10 のべき乗の対数にする。 */
export function FigureBars({
  figure,
  width: boxWidth,
}: Readonly<{ figure: QuriFigureBars; width: number }>) {
  const t = useTranslation()
  const items = figure.items
  const log = !!figure.y?.log
  const width = Math.max(MIN_FIGURE_WIDTH, boxWidth)
  const [bottom, top] = valueRange(
    items.map((item) => item.value),
    log
  )
  const left = 30 + Math.max(textWidth(formatNumber(top)), textWidth(formatNumber(bottom)))
  const slot = (width - left - 10) / items.length
  // 名前は棒の幅で 2 行まで折り返す
  const labels = items.map((item) => wrapText(item.label, slot - 4, LABEL_FONT_SIZE).slice(0, 2))
  const labelHeight = Math.max(...labels.map((lines) => lines.length)) * LABEL_LINE_HEIGHT
  const area: PlotArea = { left, top: 20, width: width - left - 10, height: 200 }
  const height = area.top + area.height + 12 + labelHeight
  const scale = (v: number) => (log ? Math.log10(v) : v)
  const sy = (v: number) =>
    area.top + area.height * (1 - (scale(v) - scale(bottom)) / (scale(top) - scale(bottom)))
  // 棒の根もと。対数の目盛りでは一番下、普通の目盛りでは 0
  const baseY = log ? area.top + area.height : sy(0)
  const anyEmphasis = items.some((item) => item.emphasis)

  return (
    <>
      <FigureSvg width={width} height={height}>
        <YAxisGrid
          ticks={log ? logTicks(bottom, top) : niceTicks(bottom, top)}
          sy={sy}
          area={area}
        />
        {items.map((item, index) => {
          const x = area.left + index * slot + slot * 0.18
          const barWidth = slot * 0.64
          const y = sy(item.value)
          const highlighted = item.emphasis || !anyEmphasis
          const negative = !log && item.value < 0
          return (
            <g key={`${item.label}-${index}`}>
              <rect
                x={x}
                y={Math.min(y, baseY)}
                width={barWidth}
                height={Math.max(Math.abs(baseY - y), 1)}
                rx={4}
                fill={highlighted ? ACCENT : MUTED}
                opacity={highlighted ? 1 : 0.55}
              />
              <text x={x + barWidth / 2} y={negative ? y + 14 : y - 6} textAnchor="middle">
                {formatNumber(item.value)}
              </text>
              {labels[index].map((line, k) => (
                <text
                  key={line + k}
                  x={x + barWidth / 2}
                  y={area.top + area.height + 16 + k * LABEL_LINE_HEIGHT}
                  textAnchor="middle"
                  fontSize={LABEL_FONT_SIZE}
                >
                  {line}
                </text>
              ))}
            </g>
          )
        })}
        <AxisFrame
          area={area}
          zeroY={!log && bottom < 0 ? baseY : undefined}
          yLabel={figure.y?.label}
          xLabelY={height}
        />
      </FigureSvg>
      {log && <FigureNote>{t('chat_figure_log_scale_y')}</FigureNote>}
    </>
  )
}
