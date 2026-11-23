import { BORDER, MUTED } from './figure-colors'
import { formatTicks } from './layout'

export type PlotArea = Readonly<{ left: number; top: number; width: number; height: number }>

export function YAxisGrid({
  ticks,
  sy,
  area,
}: Readonly<{ ticks: number[]; sy: (y: number) => number; area: PlotArea }>) {
  const labels = formatTicks(ticks)
  return ticks.map((tick, k) => (
    <g key={tick}>
      <line
        x1={area.left}
        x2={area.left + area.width}
        y1={sy(tick)}
        y2={sy(tick)}
        stroke={BORDER}
      />
      <text x={area.left - 8} y={sy(tick) + 4} textAnchor="end" fill={MUTED}>
        {labels[k]}
      </text>
    </g>
  ))
}

/** grid のときは縦の格子線、そうでなければ軸の下の短い線を描く。 */
export function XAxisTicks({
  ticks,
  sx,
  area,
  grid = false,
}: Readonly<{ ticks: number[]; sx: (x: number) => number; area: PlotArea; grid?: boolean }>) {
  const bottom = area.top + area.height
  const labels = formatTicks(ticks)
  return ticks.map((tick, k) => (
    <g key={tick}>
      <line
        x1={sx(tick)}
        x2={sx(tick)}
        y1={grid ? area.top : bottom}
        y2={grid ? bottom : bottom + 4}
        stroke={grid ? BORDER : MUTED}
      />
      <text x={sx(tick)} y={bottom + 17} textAnchor="middle" fill={MUTED}>
        {labels[k]}
      </text>
    </g>
  ))
}

export function AxisFrame({
  area,
  zeroY,
  xLabel,
  yLabel,
  xLabelY,
}: Readonly<{
  area: PlotArea
  zeroY?: number
  xLabel?: string
  yLabel?: string
  xLabelY: number
}>) {
  const bottom = area.top + area.height
  const middleY = area.top + area.height / 2
  return (
    <>
      <line x1={area.left} x2={area.left + area.width} y1={bottom} y2={bottom} stroke={MUTED} />
      {zeroY !== undefined && (
        <line
          x1={area.left}
          x2={area.left + area.width}
          y1={zeroY}
          y2={zeroY}
          stroke={MUTED}
          strokeWidth={0.8}
        />
      )}
      {xLabel && (
        <text x={area.left + area.width / 2} y={xLabelY} textAnchor="middle">
          {xLabel}
        </text>
      )}
      {yLabel && (
        <text x={12} y={middleY} textAnchor="middle" transform={`rotate(-90 12 ${middleY})`}>
          {yLabel}
        </text>
      )}
    </>
  )
}
