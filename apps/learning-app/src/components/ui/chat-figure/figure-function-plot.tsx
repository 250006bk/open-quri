import type { QuriFigureFunctionPlot } from '@quri/contracts/figure'
import { useTranslation } from '@/i18n/messages'
import { compileExpression } from './expression'
import { FigureLegend, FigureNote, FigureSvg } from './figure-parts'
import { formatNumber, logTicks, niceTicks, seriesStyles, textWidth } from './layout'

const SAMPLES = 300

type Point = [number, number]
type Series = QuriFigureFunctionPlot['series'][number]
type Axis = { min?: number; max?: number } | undefined

const toScale = (value: number, log: boolean) => (log ? Math.log10(value) : value)

/** データ点の線は描ける点だけを残し、式の線は x の範囲から点を計算する。 */
function seriesPoints(series: Series, [x0, x1]: Point, logX: boolean, logY: boolean): Point[] {
  const drawable = ([x, y]: Point) =>
    Number.isFinite(y) && Math.abs(y) < 1e12 && (!logX || x > 0) && (!logY || y > 0)
  if ('points' in series) return (series.points as Point[]).filter(drawable)
  const fn = compileExpression(series.expr)
  if (!fn) return []
  const [s0, s1] = [toScale(x0, logX), toScale(x1, logX)]
  return Array.from({ length: SAMPLES + 1 }, (_, k): Point => {
    const scaled = s0 + ((s1 - s0) * k) / SAMPLES
    const x = logX ? 10 ** scaled : scaled
    return [x, fn(x)]
  }).filter(drawable)
}

/**
 * 軸の範囲。対数の軸は 10 のべき乗に広げる。普通の軸は、指定がない側だけ少し余白を取る。
 */
function axisRange([low, high]: Point, axis: Axis, log: boolean, padRatio: number): Point {
  const lo = axis?.min ?? low
  const hi = axis?.max ?? high
  if (log) return [10 ** Math.floor(Math.log10(lo)), 10 ** Math.ceil(Math.log10(hi))]
  const pad = (hi - lo) * padRatio || (padRatio ? 1 : 0)
  return [axis?.min === undefined ? lo - pad : lo, axis?.max === undefined ? hi + pad : hi]
}

function logScaleNote(logX: boolean, logY: boolean) {
  if (logX && logY) return 'chat_figure_log_scale_xy'
  if (logX) return 'chat_figure_log_scale_x'
  if (logY) return 'chat_figure_log_scale_y'
  return null
}

/** 関数のグラフ。式の線は x の範囲から点を計算し、データ点の線は点を結んで描く。 */
export function FigureFunctionPlot({
  figure,
  width: boxWidth,
}: Readonly<{
  figure: QuriFigureFunctionPlot
  width: number
}>) {
  const t = useTranslation()
  const width = Math.max(300, boxWidth)
  const height = Math.round(Math.min(300, width * 0.62))
  const margin = { left: 52, right: 14, top: 26, bottom: 42 }
  const plotWidth = width - margin.left - margin.right
  const plotHeight = height - margin.top - margin.bottom
  const logX = !!figure.x.log
  const logY = !!figure.y?.log
  const series = figure.series
  const styles = seriesStyles(series)

  const dataPoints = series.flatMap((s) => ('points' in s ? s.points : []))
  const rawX: [number, number] = [
    figure.x.min ?? Math.min(...dataPoints.map((p) => p[0])),
    figure.x.max ?? Math.max(...dataPoints.map((p) => p[0])),
  ]
  const lines = series.map((s) => seriesPoints(s, rawX, logX, logY))
  const [x0, x1] = axisRange(rawX, figure.x, logX, 0)
  const ys = lines.flat().map((p) => p[1])
  const [y0, y1] = axisRange([Math.min(...ys), Math.max(...ys)], figure.y, logY, 0.06)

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
  const logNote = logScaleNote(logX, logY)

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
      {logNote && <FigureNote>{t(logNote)}</FigureNote>}
    </>
  )
}
