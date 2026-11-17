import type { QuriFigureBars } from '@quri/contracts/figure'
import { useTranslation } from '@/i18n/messages'
import { FigureNote, FigureSvg } from './figure-parts'
import { formatNumber, niceTicks, textWidth } from './layout'

/** 棒グラフ。値の幅が広いときは、縦の目盛りを 10 のべき乗の対数にする。 */
export function FigureBars({
  figure,
  width: boxWidth,
}: Readonly<{ figure: QuriFigureBars; width: number }>) {
  const t = useTranslation()
  const items = figure.items
  const log = figure.y_scale === 'log'
  const width = Math.max(300, boxWidth)
  const height = 260
  const values = items.map((item) => item.value)
  const maxValue = Math.max(...values)
  const top = log ? 10 ** Math.ceil(Math.log10(maxValue)) : maxValue * 1.12
  const bottom = log ? 10 ** Math.floor(Math.log10(Math.min(...values))) : 0
  const margin = { left: 30 + textWidth(formatNumber(top)), right: 10, top: 20, bottom: 40 }
  const plotWidth = width - margin.left - margin.right
  const plotHeight = height - margin.top - margin.bottom
  const sy = (v: number) =>
    log
      ? margin.top +
        plotHeight *
          (1 - (Math.log10(v) - Math.log10(bottom)) / (Math.log10(top) - Math.log10(bottom)))
      : margin.top + plotHeight * (1 - v / top)
  const ticks = log
    ? Array.from({ length: Math.round(Math.log10(top / bottom)) + 1 }, (_, i) => bottom * 10 ** i)
    : niceTicks(0, top)
  const slot = plotWidth / items.length
  const anyEmphasis = items.some((item) => item.emphasis)

  return (
    <>
      <FigureSvg width={width} height={height} caption={figure.caption}>
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={margin.left}
              x2={margin.left + plotWidth}
              y1={sy(tick)}
              y2={sy(tick)}
              stroke="var(--border)"
            />
            <text
              x={margin.left - 8}
              y={sy(tick) + 4}
              textAnchor="end"
              fill="var(--muted-foreground)"
            >
              {formatNumber(tick)}
            </text>
          </g>
        ))}
        {items.map((item, index) => {
          const x = margin.left + index * slot + slot * 0.18
          const barWidth = slot * 0.64
          const y = sy(item.value)
          const highlighted = item.emphasis || !anyEmphasis
          return (
            <g key={index}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={margin.top + plotHeight - y}
                rx={4}
                fill={highlighted ? 'var(--accent)' : 'var(--muted-foreground)'}
                opacity={highlighted ? 1 : 0.55}
              />
              <text x={x + barWidth / 2} y={y - 6} textAnchor="middle">
                {formatNumber(item.value)}
              </text>
              <text
                x={x + barWidth / 2}
                y={margin.top + plotHeight + 18}
                textAnchor="middle"
                fontSize={textWidth(item.label) > slot - 4 ? 10 : 12}
              >
                {item.label}
              </text>
            </g>
          )
        })}
        <line
          x1={margin.left}
          x2={margin.left + plotWidth}
          y1={margin.top + plotHeight}
          y2={margin.top + plotHeight}
          stroke="var(--muted-foreground)"
        />
        {figure.y_label && (
          <text
            x={12}
            y={margin.top + plotHeight / 2}
            textAnchor="middle"
            transform={`rotate(-90 12 ${margin.top + plotHeight / 2})`}
          >
            {figure.y_label}
          </text>
        )}
      </FigureSvg>
      {log && <FigureNote>{t('chat_figure_log_scale_y')}</FigureNote>}
    </>
  )
}
