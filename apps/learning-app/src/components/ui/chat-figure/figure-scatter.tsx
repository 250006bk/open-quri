import type { QuriFigureScatter } from '@quri/contracts/figure'
import { useTranslation } from '@/i18n/messages'
import { FigureLegend, FigureNote, FigureSvg } from './figure-parts'
import { formatNumber, niceTicks, seriesStyles, textWidth } from './layout'

/** 点の集まりごとに形を変え、色が見分けにくくても区別できるようにする。 */
const SHAPES = ['circle', 'square', 'diamond', 'triangle'] as const
const SYMBOLS = ['●', '■', '◆', '▲']

function Marker({
  shape,
  x,
  y,
  color,
}: {
  shape: (typeof SHAPES)[number]
  x: number
  y: number
  color: string
}) {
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

/** 散布図。点の集まりと、回帰直線や決定境界の線を描く。 */
export function FigureScatter({
  figure,
  width: boxWidth,
}: Readonly<{
  figure: QuriFigureScatter
  width: number
}>) {
  const t = useTranslation()
  const width = Math.max(300, boxWidth)
  const equal = !!figure.equal_axes
  const height = equal ? Math.min(width, 380) : Math.round(Math.min(300, width * 0.66))
  const margin = { left: 48, right: 14, top: 14, bottom: 42 }
  const groups = figure.groups
  const lines = figure.lines ?? []
  const xs = [
    ...groups.flatMap((g) => g.points.map((p) => p[0])),
    ...lines.flatMap((l) => [l.from[0], l.to[0]]),
  ]
  const ys = [
    ...groups.flatMap((g) => g.points.map((p) => p[1])),
    ...lines.flatMap((l) => [l.from[1], l.to[1]]),
  ]
  const padX = (Math.max(...xs) - Math.min(...xs)) * 0.08 || 1
  const padY = (Math.max(...ys) - Math.min(...ys)) * 0.08 || 1
  const x0 = Math.min(...xs) - padX
  const x1 = Math.max(...xs) + padX
  const y0 = Math.min(...ys) - padY
  const y1 = Math.max(...ys) + padY
  let plotWidth = width - margin.left - margin.right
  let plotHeight = height - margin.top - margin.bottom
  if (equal) {
    const scale = Math.min(plotWidth / (x1 - x0), plotHeight / (y1 - y0))
    plotWidth = scale * (x1 - x0)
    plotHeight = scale * (y1 - y0)
  }
  const sx = (x: number) => margin.left + ((x - x0) / (x1 - x0)) * plotWidth
  const sy = (y: number) => margin.top + (1 - (y - y0) / (y1 - y0)) * plotHeight
  const styles = seriesStyles(groups)
  const pointsOnScreen = groups.flatMap((g) => g.points.map(([x, y]) => [sx(x), sy(y)]))
  // 線の名前は、線に沿った位置の両側から、点にも線にも重ならず図の中に収まる位置を選ぶ
  const placeLineLabel = (label: string, [x1, y1]: number[], [x2, y2]: number[]) => {
    const w = textWidth(label, 11)
    const length = Math.hypot(x2 - x1, y2 - y1) || 1
    const [nx, ny] = [-(y2 - y1) / length, (x2 - x1) / length]
    const overlaps = (box: { x: number; y: number }) => {
      const hitsPoint = pointsOnScreen.some(
        ([px, py]) => px > box.x - 5 && px < box.x + w + 5 && py > box.y - 16 && py < box.y + 5
      )
      let hitsLine = false
      for (let k = 0; k <= 1 && !hitsLine; k += 0.02) {
        const [lx, ly] = [x1 + (x2 - x1) * k, y1 + (y2 - y1) * k]
        hitsLine = lx > box.x - 2 && lx < box.x + w + 2 && ly > box.y - 13 && ly < box.y + 3
      }
      return hitsPoint || hitsLine
    }
    const inside = (box: { x: number; y: number }) =>
      box.x >= margin.left &&
      box.x + w <= margin.left + plotWidth &&
      box.y - 11 >= margin.top &&
      box.y <= margin.top + plotHeight
    const candidates = [0.85, 0.65, 0.35, 0.15].flatMap((k) =>
      [14, -14, 24, -24].map((d) => {
        const [cx, cy] = [x1 + (x2 - x1) * k + nx * d, y1 + (y2 - y1) * k + ny * d]
        return { x: cx - w / 2, y: cy + 4 }
      })
    )
    return candidates.find((c) => inside(c) && !overlaps(c)) ?? candidates[0]
  }
  const lineColor = (emphasis?: boolean) => (emphasis ? 'var(--accent)' : 'var(--foreground)')

  return (
    <>
      <FigureSvg
        width={width}
        height={margin.top + plotHeight + margin.bottom}
        caption={figure.caption}
      >
        {niceTicks(y0, y1).map((tick) => (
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
        {niceTicks(x0, x1, width < 420 ? 4 : 6).map((tick) => (
          <g key={`x${tick}`}>
            <line
              x1={sx(tick)}
              x2={sx(tick)}
              y1={margin.top}
              y2={margin.top + plotHeight}
              stroke="var(--border)"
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
        {figure.x?.label && (
          <text
            x={margin.left + plotWidth / 2}
            y={margin.top + plotHeight + 36}
            textAnchor="middle"
          >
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
        {groups.map((group, gi) =>
          group.points.map((p, pi) => (
            <Marker
              key={`${gi}-${pi}`}
              shape={SHAPES[gi]}
              x={sx(p[0])}
              y={sy(p[1])}
              color={styles[gi].color}
            />
          ))
        )}
        {lines.map((line, index) => (
          <g key={`l${index}`}>
            <line
              x1={sx(line.from[0])}
              y1={sy(line.from[1])}
              x2={sx(line.to[0])}
              y2={sy(line.to[1])}
              stroke={lineColor(line.emphasis)}
              strokeWidth={2}
              strokeDasharray={line.dashed ? '6 4' : undefined}
            />
            {line.label && (
              <text
                {...placeLineLabel(
                  line.label,
                  [sx(line.from[0]), sy(line.from[1])],
                  [sx(line.to[0]), sy(line.to[1])]
                )}
                fontSize={11}
                fill={lineColor(line.emphasis)}
              >
                {line.label}
              </text>
            )}
          </g>
        ))}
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
