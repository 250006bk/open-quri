import type {
  QuriFigureAxis,
  QuriFigureFunctionPlot,
  QuriFigurePoint,
} from '@quri/contracts/figure'
import { useId } from 'react'
import { useTranslation } from '@/i18n/messages'
import { AxisFrame, XAxisTicks, YAxisGrid, type PlotArea } from './figure-axes'
import { MUTED, seriesStyles } from './figure-colors'
import { FigureLegend, FigureNote, FigureSvg } from './figure-parts'
import { compileExpression } from './expression'
import {
  dataSegments,
  expressionRange,
  expressionSegments,
  splitAtJumps,
  valueBounds,
  type Segment,
} from './function-plot-layout'
import { ensureSpan, logRange, logTicks, MIN_FIGURE_WIDTH, niceTicks, textWidth } from './layout'

/** valueAt は式の線だけが持つ。データの線は点を書かれた順に結び、式の線だけ値の跳びで切る。 */
type Line = {
  label: string
  emphasis?: boolean
  segments: Segment[]
  valueAt?: (x: number) => number
}

/** 軸の範囲。対数の軸は 10 のべき乗まで広げ、普通の軸は指定がない側だけ余白を取る。 */
function axisRange(
  [low, high]: QuriFigurePoint,
  axis: QuriFigureAxis | undefined,
  padRatio: number
): QuriFigurePoint {
  const lo = axis?.min ?? low
  const hi = axis?.max ?? high
  if (axis?.log) {
    // 指定した端はそのまま使い、指定のない端だけを 10 のべき乗まで広げる
    const [autoLow, autoHigh] = logRange(lo, hi)
    const [from, to] = [axis.min ?? autoLow, axis.max ?? autoHigh]
    return from < to ? [from, to] : [autoLow, autoHigh]
  }
  // 片側だけ指定した端が線の反対側の端を越えると軸が逆向きになるので、指定を使わず線から決める
  if (lo > hi) return axisRange([low, high], undefined, padRatio)
  const pad = (hi - lo) * padRatio
  return ensureSpan(
    axis?.min === undefined ? lo - pad : lo,
    axis?.max === undefined ? hi + pad : hi
  )
}

function logScaleNote(logX: boolean, logY: boolean) {
  if (logX && logY) return 'chat_figure_log_scale_xy'
  if (logX) return 'chat_figure_log_scale_x'
  if (logY) return 'chat_figure_log_scale_y'
  return null
}

/** 縦の範囲を決める値。指定した端が、外れ値を除いた端を越えるときは、軸が逆向きにならないよう除く前の値を使う。 */
function yBounds(lines: Line[], axis: QuriFigureAxis | undefined): QuriFigurePoint {
  const [low, high] = valueBounds(lines)
  const ys = lines.flatMap((line) => line.segments.flat().map((p) => p[1]))
  return [
    axis?.max !== undefined && axis.max <= low ? Math.min(...ys) : low,
    axis?.min !== undefined && axis.min >= high ? Math.max(...ys) : high,
  ]
}

/** 関数のグラフ。式の線は x の範囲から点を計算し、データの線は点を結んで描く。 */
export function FigureFunctionPlot({
  figure,
  width: boxWidth,
}: Readonly<{
  figure: QuriFigureFunctionPlot
  width: number
}>) {
  const t = useTranslation()
  const clipId = useId()
  const width = Math.max(MIN_FIGURE_WIDTH, boxWidth)
  const height = Math.round(Math.min(300, width * 0.62))
  const area: PlotArea = { left: 52, top: 26, width: width - 66, height: height - 68 }
  const logX = !!figure.x?.log
  const logY = !!figure.y?.log
  const range = expressionRange(figure.x)

  // 式の線があるときに range があることと、線が 1 本以上あることは、図の形式の検証で確かめている
  const lines: Line[] = [
    ...(figure.series ?? []).map((s) => ({
      ...s,
      segments: range ? expressionSegments(s.expr, range, logX, logY) : [],
      valueAt: compileExpression(s.expr) ?? undefined,
    })),
    ...(figure.data ?? []).map((d) => ({
      ...d,
      segments: dataSegments(d.points, logX, logY),
    })),
  ]
  const xs = lines.flatMap((line) => line.segments.flat().map((p) => p[0]))
  const [x0, x1] = axisRange([Math.min(...xs), Math.max(...xs)], figure.x, 0)
  const [y0, y1] = axisRange(yBounds(lines, figure.y), figure.y, 0.06)

  const toScale = (value: number, log: boolean) => (log ? Math.log10(value) : value)
  const sx = (x: number) =>
    area.left +
    ((toScale(x, logX) - toScale(x0, logX)) / (toScale(x1, logX) - toScale(x0, logX))) * area.width
  const sy = (y: number) =>
    area.top +
    (1 - (toScale(y, logY) - toScale(y0, logY)) / (toScale(y1, logY) - toScale(y0, logY))) *
      area.height

  const styles = seriesStyles(lines)
  // 強調した線を最後に描いて、ほかの線の上に出す
  const drawOrder = [...lines.keys()].sort(
    (a, b) => Number(!!lines[a].emphasis) - Number(!!lines[b].emphasis)
  )
  const logNote = logScaleNote(logX, logY)
  const pathOf = (line: Line) =>
    line.segments
      .flatMap((segment) =>
        line.valueAt ? splitAtJumps(segment, y1 - y0, line.valueAt) : [segment]
      )
      .map((segment) =>
        segment
          .map((p, k) => `${k ? 'L' : 'M'}${sx(p[0]).toFixed(1)},${sy(p[1]).toFixed(1)}`)
          .join('')
      )
      .join('')
  // 狭い画面では x の目盛りを減らし、数字どうしが重ならないようにする
  const xTickCount = width < 420 ? 4 : 6

  return (
    <>
      <FigureSvg width={width} height={height}>
        <YAxisGrid ticks={logY ? logTicks(y0, y1) : niceTicks(y0, y1)} sy={sy} area={area} />
        <XAxisTicks
          ticks={logX ? logTicks(x0, x1) : niceTicks(x0, x1, xTickCount)}
          sx={sx}
          area={area}
        />
        <AxisFrame
          area={area}
          zeroY={!logY && y0 < 0 && y1 > 0 ? sy(0) : undefined}
          xLabel={figure.x?.label}
          yLabel={figure.y?.label}
          xLabelY={height - 4}
        />
        {(figure.marks ?? []).map((mark) => {
          const x = sx(mark.x)
          if (x < area.left || x > area.left + area.width) return null
          const half = textWidth(mark.label) / 2
          const labelX = Math.min(Math.max(x, area.left + half), area.left + area.width - half)
          return (
            <g key={`${mark.x}-${mark.label}`}>
              <line
                x1={x}
                x2={x}
                y1={area.top}
                y2={area.top + area.height}
                stroke={MUTED}
                strokeDasharray="4 4"
              />
              <text x={labelX} y={area.top - 8} textAnchor="middle" fill={MUTED}>
                {mark.label}
              </text>
            </g>
          )
        })}
        <defs>
          <clipPath id={clipId}>
            <rect x={area.left} y={area.top} width={area.width} height={area.height} />
          </clipPath>
        </defs>
        {/* 軸の範囲の外の値は、端の値として描かずに切り取る */}
        <g clipPath={`url(#${clipId})`}>
          {drawOrder.map((index) => (
            <g key={lines[index].label + index}>
              <path
                d={pathOf(lines[index])}
                fill="none"
                stroke={styles[index].color}
                strokeWidth={lines[index].emphasis ? 2.4 : 1.8}
                strokeDasharray={styles[index].dash}
                strokeLinejoin="round"
              />
              {!lines[index].valueAt &&
                lines[index].segments
                  .flat()
                  .map(([x, y]) => (
                    <circle
                      key={`${x},${y}`}
                      cx={sx(x)}
                      cy={sy(y)}
                      r={3}
                      fill={styles[index].color}
                    />
                  ))}
            </g>
          ))}
        </g>
      </FigureSvg>
      {lines.length > 1 && (
        <FigureLegend items={lines.map((line, i) => ({ label: line.label, ...styles[i] }))} />
      )}
      {logNote && <FigureNote>{t(logNote)}</FigureNote>}
    </>
  )
}
