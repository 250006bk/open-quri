import type { QuriFigureFunctionPlot } from '@quri/contracts/figure'
import { useTranslation } from '@/i18n/messages'
import { compileExpression } from './expression'
import { FigureLegend, FigureNote, FigureSvg } from './figure-parts'
import { formatNumber, logTicks, niceTicks, seriesStyles, textWidth } from './layout'

const SAMPLES = 300

type Point = [number, number]

/** 関数のグラフ。式の線は x の範囲から点を計算し、データ点の線は点を結んで描く。 */
export function FigureFunctionPlot({
  figure,
  width: boxWidth,
}: {
  figure: QuriFigureFunctionPlot
  width: number
}) {
  const t = useTranslation()
  const width = Math.max(300, boxWidth)
  const height = Math.round(Math.min(300, width * 0.62))
  const margin = { left: 52, right: 14, top: 26, bottom: 42 }
  const plotWidth = width - margin.left - margin.right
  const plotHeight = height - margin.top - margin.bottom
  const logX = !!figure.x.log
  const logY = !!figure.y?.log
  const toScale = (value: number, log: boolean) => (log ? Math.log10(value) : value)
  const series = figure.series
  const styles = seriesStyles(series)

  const dataPoints = series.flatMap((s) => ('points' in s ? s.points : []))
  let x0 = figure.x.min ?? Math.min(...dataPoints.map((p) => p[0]))
  let x1 = figure.x.max ?? Math.max(...dataPoints.map((p) => p[0]))

  const lines: Point[][] = series.map((s) => {
    if ('points' in s) {
      return s.points.filter(
        ([x, y]) => Number.isFinite(y) && (!logX || x > 0) && (!logY || y > 0)
      ) as Point[]
    }
    const fn = compileExpression(s.expr)
    if (!fn) return []
    const points: Point[] = []
    for (let k = 0; k <= SAMPLES; k++) {
      const tx = toScale(x0, logX) + ((toScale(x1, logX) - toScale(x0, logX)) * k) / SAMPLES
      const x = logX ? 10 ** tx : tx
      const y = fn(x)
      if (Number.isFinite(y) && Math.abs(y) < 1e12 && (!logY || y > 0)) points.push([x, y])
    }
    return points
  })

  const ys = lines.flat().map((p) => p[1])
  let y0 = figure.y?.min ?? Math.min(...ys)
  let y1 = figure.y?.max ?? Math.max(...ys)
  if (logY) {
    y0 = 10 ** Math.floor(Math.log10(y0))
    y1 = 10 ** Math.ceil(Math.log10(y1))
  } else {
    const pad = (y1 - y0) * 0.06 || 1
    if (figure.y?.min === undefined) y0 -= pad
    if (figure.y?.max === undefined) y1 += pad
  }
  if (logX) {
    x0 = 10 ** Math.floor(Math.log10(x0))
    x1 = 10 ** Math.ceil(Math.log10(x1))
  }

  const sx = (x: number) =>
    margin.left +
    ((toScale(x, logX) - toScale(x0, logX)) / (toScale(x1, logX) - toScale(x0, logX))) * plotWidth
  const sy = (y: number) =>
    margin.top +
    (1 - (toScale(y, logY) - toScale(y0, logY)) / (toScale(y1, logY) - toScale(y0, logY))) *
      plotHeight
  const clampY = (y: number) => sy(Math.min(Math.max(y, y0), y1))

  const yTicks = logY ? logTicks(y0, y1) : niceTicks(y0, y1)
  const xTicks = logX ? logTicks(x0, x1) : niceTicks(x0, x1, width < 420 ? 4 : 6)
  // 強調した線を最後に描いて、ほかの線の上に出す
  const drawOrder = [...lines.keys()].sort(
    (a, b) => Number(!!series[a].emphasis) - Number(!!series[b].emphasis)
  )
  const logNote =
    logX && logY
      ? 'chat_figure_log_scale_xy'
      : logX
        ? 'chat_figure_log_scale_x'
        : 'chat_figure_log_scale_y'

  return (
    <>
      <FigureSvg width={width} height={height} caption={figure.caption}>
        {yTicks.map((tick) => (
          <g key={`y${tick}`}>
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
        {xTicks.map((tick) => (
          <g key={`x${tick}`}>
            <line
              x1={sx(tick)}
              x2={sx(tick)}
              y1={margin.top + plotHeight}
              y2={margin.top + plotHeight + 4}
              stroke="var(--muted-foreground)"
            />
            <text
              x={sx(tick)}
              y={margin.top + plotHeight + 17}
              textAnchor="middle"
              fill="var(--muted-foreground)"
            >
              {formatNumber(tick)}
            </text>
          </g>
        ))}
        <line
          x1={margin.left}
          x2={margin.left + plotWidth}
          y1={margin.top + plotHeight}
          y2={margin.top + plotHeight}
          stroke="var(--muted-foreground)"
        />
        {!logY && y0 < 0 && y1 > 0 && (
          <line
            x1={margin.left}
            x2={margin.left + plotWidth}
            y1={sy(0)}
            y2={sy(0)}
            stroke="var(--muted-foreground)"
            strokeWidth={0.8}
          />
        )}
        {figure.x.label && (
          <text x={margin.left + plotWidth / 2} y={height - 4} textAnchor="middle">
            {figure.x.label}
          </text>
        )}
        {figure.y?.label && (
          <text
            x={12}
            y={margin.top + plotHeight / 2}
            textAnchor="middle"
            transform={`rotate(-90 12 ${margin.top + plotHeight / 2})`}
          >
            {figure.y.label}
          </text>
        )}
        {(figure.marks ?? []).map((mark, index) => {
          const x = sx(mark.x)
          if (x < margin.left || x > margin.left + plotWidth) return null
          const labelWidth = textWidth(mark.label)
          const labelX = Math.min(
            Math.max(x, margin.left + labelWidth / 2),
            margin.left + plotWidth - labelWidth / 2
          )
          return (
            <g key={`m${index}`}>
              <line
                x1={x}
                x2={x}
                y1={margin.top}
                y2={margin.top + plotHeight}
                stroke="var(--muted-foreground)"
                strokeDasharray="4 4"
              />
              <text
                x={labelX}
                y={margin.top - 8}
                textAnchor="middle"
                fill="var(--muted-foreground)"
              >
                {mark.label}
              </text>
            </g>
          )
        })}
        {drawOrder.map((index) => (
          <g key={`s${index}`}>
            <path
              d={lines[index]
                .map((p, k) => `${k ? 'L' : 'M'}${sx(p[0]).toFixed(1)},${clampY(p[1]).toFixed(1)}`)
                .join('')}
              fill="none"
              stroke={styles[index].color}
              strokeWidth={series[index].emphasis ? 2.4 : 1.8}
              strokeDasharray={styles[index].dash}
              strokeLinejoin="round"
            />
            {'points' in series[index] &&
              lines[index].map((p, k) => (
                <circle key={k} cx={sx(p[0])} cy={clampY(p[1])} r={3} fill={styles[index].color} />
              ))}
          </g>
        ))}
      </FigureSvg>
      {series.length > 1 && (
        <FigureLegend items={series.map((s, i) => ({ label: s.label, ...styles[i] }))} />
      )}
      {(logX || logY) && <FigureNote>{t(logNote)}</FigureNote>}
    </>
  )
}
