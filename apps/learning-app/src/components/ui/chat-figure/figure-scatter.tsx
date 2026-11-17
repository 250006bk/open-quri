import type { QuriFigureScatter } from '@quri/contracts/figure'
import { useTranslation } from '@/i18n/messages'
import { AxisFrame, XAxisTicks, YAxisGrid, type PlotArea } from './figure-axes'
import { emphasisColor, seriesStyles } from './figure-colors'
import { FigureLegend, FigureNote, FigureSvg } from './figure-parts'
import { boxHitsSegment, type Box, type LineSegment } from './label-placement'
import { ensureSpan, MIN_FIGURE_WIDTH, niceTicks, textWidth } from './layout'

/** 点の集まりごとに形を変え、色が見分けにくくても区別できるようにする。 */
const SHAPES = ['circle', 'square', 'diamond', 'triangle'] as const
const SYMBOLS = ['●', '■', '◆', '▲']
const LABEL_FONT_SIZE = 11

function Marker({
  shape,
  x,
  y,
  color,
}: Readonly<{ shape: (typeof SHAPES)[number]; x: number; y: number; color: string }>) {
  const r = 4
  if (shape === 'circle') return <circle cx={x} cy={y} r={r} fill={color} fillOpacity={0.85} />
  if (shape === 'square')
    return <rect x={x - r} y={y - r} width={2 * r} height={2 * r} fill={color} fillOpacity={0.85} />
  const d =
    shape === 'diamond'
      ? `M${x},${y - r - 1}L${x + r + 1},${y}L${x},${y + r + 1}L${x - r - 1},${y}Z`
      : `M${x},${y - r - 1}L${x + r + 1},${y + r}L${x - r - 1},${y + r}Z`
  return <path d={d} fill={color} fillOpacity={0.85} />
}

/** 範囲の両側に 8% の余白を取る。 */
function paddedRange(values: number[]): [number, number] {
  const [low, high] = ensureSpan(Math.min(...values), Math.max(...values))
  const pad = (high - low) * 0.08
  return [low - pad, high + pad]
}

/**
 * 線の名前の置き場所。線に沿った位置の両側から、点にも線にも重ならず、図の中に収まる位置を選ぶ。
 */
function placeLineLabel(
  label: string,
  segment: LineSegment,
  points: number[][],
  area: PlotArea
): { x: number; y: number } {
  const [x1, y1, x2, y2] = segment
  const w = textWidth(label, LABEL_FONT_SIZE)
  const length = Math.hypot(x2 - x1, y2 - y1) || 1
  const [nx, ny] = [-(y2 - y1) / length, (x2 - x1) / length]
  const toBox = ({ x, y }: { x: number; y: number }): Box => ({ x, y: y - 11, w, h: 14 })
  const free = (position: { x: number; y: number }) => {
    const box = toBox(position)
    const inside =
      box.x >= area.left &&
      box.x + w <= area.left + area.width &&
      box.y >= area.top &&
      box.y + box.h <= area.top + area.height
    const hitsPoint = points.some(
      ([px, py]) => px > box.x - 5 && px < box.x + w + 5 && py > box.y - 5 && py < box.y + box.h + 5
    )
    return inside && !hitsPoint && !boxHitsSegment(box, segment)
  }
  const candidates = [0.85, 0.65, 0.35, 0.15].flatMap((k) =>
    [14, -14, 24, -24].map((d) => ({
      x: x1 + (x2 - x1) * k + nx * d - w / 2,
      y: y1 + (y2 - y1) * k + ny * d + 4,
    }))
  )
  return candidates.find(free) ?? candidates[0]
}

/** 散布図。点の集まりと、回帰直線や決定境界の線を描く。 */
export function FigureScatter({
  figure,
  width: boxWidth,
}: Readonly<{
  figure: QuriFigureScatter
  width: number
}>) {
  const t = useTranslation()
  const width = Math.max(MIN_FIGURE_WIDTH, boxWidth)
  const equal = !!figure.equal_axes
  const height = equal ? Math.min(width, 380) : Math.round(Math.min(300, width * 0.66))
  const groups = figure.groups
  const lines = figure.lines ?? []
  const allPoints = [...groups.flatMap((g) => g.points), ...lines.flatMap((l) => [l.from, l.to])]
  const [x0, x1] = paddedRange(allPoints.map((p) => p[0]))
  const [y0, y1] = paddedRange(allPoints.map((p) => p[1]))
  let plotWidth = width - 62
  let plotHeight = height - 56
  if (equal) {
    const scale = Math.min(plotWidth / (x1 - x0), plotHeight / (y1 - y0))
    plotWidth = scale * (x1 - x0)
    plotHeight = scale * (y1 - y0)
  }
  const area: PlotArea = { left: 48, top: 14, width: plotWidth, height: plotHeight }
  const sx = (x: number) => area.left + ((x - x0) / (x1 - x0)) * area.width
  const sy = (y: number) => area.top + (1 - (y - y0) / (y1 - y0)) * area.height
  const styles = seriesStyles(groups)
  const pointsOnScreen = groups.flatMap((g) => g.points.map(([x, y]) => [sx(x), sy(y)]))

  return (
    <>
      <FigureSvg width={width} height={area.top + area.height + 42}>
        <YAxisGrid ticks={niceTicks(y0, y1)} sy={sy} area={area} />
        <XAxisTicks ticks={niceTicks(x0, x1, width < 420 ? 4 : 6)} sx={sx} area={area} grid />
        <AxisFrame
          area={area}
          xLabel={figure.x?.label}
          yLabel={figure.y?.label}
          xLabelY={area.top + area.height + 36}
        />
        {groups.map((group, gi) =>
          group.points.map(([x, y]) => (
            <Marker
              key={`${group.label}-${x},${y}`}
              shape={SHAPES[gi]}
              x={sx(x)}
              y={sy(y)}
              color={styles[gi].color}
            />
          ))
        )}
        {lines.map((line) => {
          const segment: LineSegment = [
            sx(line.from[0]),
            sy(line.from[1]),
            sx(line.to[0]),
            sy(line.to[1]),
          ]
          return (
            <g key={`${line.from}-${line.to}`}>
              <line
                x1={segment[0]}
                y1={segment[1]}
                x2={segment[2]}
                y2={segment[3]}
                stroke={emphasisColor(line.emphasis)}
                strokeWidth={2}
                strokeDasharray={line.dashed ? '6 4' : undefined}
              />
              {line.label && (
                <text
                  {...placeLineLabel(line.label, segment, pointsOnScreen, area)}
                  fontSize={LABEL_FONT_SIZE}
                  fill={emphasisColor(line.emphasis)}
                >
                  {line.label}
                </text>
              )}
            </g>
          )
        })}
      </FigureSvg>
      {groups.length > 1 && (
        <FigureLegend
          items={groups.map((g, i) => ({
            label: g.label,
            color: styles[i].color,
            symbol: SYMBOLS[i],
          }))}
        />
      )}
      {equal && <FigureNote>{t('chat_figure_equal_scale')}</FigureNote>}
    </>
  )
}
