import { useId, type ReactNode } from 'react'
import type { QuriFigureVectors } from '@quri/contracts/figure'
import { useTranslation } from '@/i18n/messages'
import { ArrowMarker, FigureLegend, FigureNote, FigureSvg } from './figure-parts'
import { formatNumber, niceTicks, textWidth } from './layout'

type Box = { x: number; y: number; w: number; h: number }
type Segment = [number, number, number, number]
type Candidate = [dx: number, dy: number, anchor: 'start' | 'middle' | 'end']

const MARKS = '①②③④⑤⑥⑦⑧⑨'

/** 線の真ん中・7 割・3 割の位置から、線と直角の向きに少しずつ離した候補を、真ん中からの差で返す。 */
function vectorLabelCandidates(x1: number, y1: number, x2: number, y2: number): Candidate[] {
  const [dx, dy] = [x2 - x1, y2 - y1]
  const length = Math.hypot(dx, dy) || 1
  const [nx, ny] = [-dy / length, dx / length]
  const anchorFor = (ox: number): Candidate[2] => {
    if (Math.abs(ox) < 4) return 'middle'
    return ox > 0 ? 'start' : 'end'
  }
  return [0.5, 0.7, 0.3].flatMap((k) =>
    [10, -10, 20, -20, 32, -32].map((distance): Candidate => {
      const [ox, oy] = [nx * distance, ny * distance]
      return [dx * (k - 0.5) + ox, dy * (k - 0.5) + oy + 4, anchorFor(ox)]
    })
  )
}

/** 候補の位置と揃え方から、ラベルの左端を求める。 */
function labelLeft(x: number, width: number, anchor: Candidate[2]) {
  if (anchor === 'end') return x - width
  if (anchor === 'middle') return x - width / 2
  return x
}

/**
 * ベクトルと点。縦横の目盛りを常に同じ縮尺にして、向きと長さを正しく見せる。
 * ラベルは線やほかのラベルに重ならない位置を順に探し、置けないときは番号だけを置いて図の下に回す。
 */
export function FigureVectors({
  figure,
  width: boxWidth,
}: Readonly<{
  figure: QuriFigureVectors
  width: number
}>) {
  const t = useTranslation()
  const markerId = useId().replaceAll(':', '')
  const size = Math.min(400, Math.max(300, boxWidth))
  const margin = 36
  const vectors = figure.vectors
  const points = figure.points ?? []
  const coords = [[0, 0], ...vectors.flatMap((v) => [v.from, v.to]), ...points.map((p) => p.at)]
  const xs = coords.map((c) => c[0])
  const ys = coords.map((c) => c[1])
  const flat = coords.flat()
  const pad = (Math.max(...flat) - Math.min(...flat)) * 0.18 || 1
  const span =
    Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) + 2 * pad
  const originX = (Math.max(...xs) + Math.min(...xs)) / 2 - span / 2
  const originY = (Math.max(...ys) + Math.min(...ys)) / 2 - span / 2
  const scale = (size - 2 * margin) / span
  const sx = (x: number) => margin + (x - originX) * scale
  const sy = (y: number) => size - margin - (y - originY) * scale

  const segments: Segment[] = vectors.map((v) => [
    sx(v.from[0]),
    sy(v.from[1]),
    sx(v.to[0]),
    sy(v.to[1]),
  ])
  const showYAxis = originX < 0 && originX + span > 0
  const showXAxis = originY < 0 && originY + span > 0
  if (showYAxis) segments.push([sx(0), margin, sx(0), size - margin])
  if (showXAxis) segments.push([margin, sy(0), size - margin, sy(0)])

  const xTicks = niceTicks(originX, originX + span, 6)
  const yTicks = niceTicks(originY, originY + span, 6)
  // 目盛りの数字も、ラベルを重ねない場所として先に置いておく
  const placed: Box[] = [
    ...xTicks.map((tick) => {
      const w = textWidth(formatNumber(tick), 11)
      return { x: sx(tick) - w / 2, y: size - margin + 5, w, h: 13 }
    }),
    ...yTicks.map((tick) => {
      const w = textWidth(formatNumber(tick), 11)
      return { x: margin - 6 - w, y: sy(tick) - 7, w, h: 13 }
    }),
  ]
  const notes: { mark: string; text: string; color: string }[] = []
  const labels: ReactNode[] = []
  const inBox = (b: Box, x: number, y: number) =>
    x > b.x - 3 && x < b.x + b.w + 3 && y > b.y - 2 && y < b.y + b.h + 2
  const hitsSegment = (b: Box) =>
    segments.some(([x1, y1, x2, y2]) => {
      for (let k = 0; k <= 1; k += 0.02)
        if (inBox(b, x1 + (x2 - x1) * k, y1 + (y2 - y1) * k)) return true
      return false
    })
  const hits = (b: Box) =>
    placed.some((p) => b.x < p.x + p.w && b.x + b.w > p.x && b.y < p.y + p.h && b.y + b.h > p.y) ||
    hitsSegment(b)

  const placeLabel = (
    ax: number,
    ay: number,
    text: string,
    color: string,
    candidates: Candidate[]
  ) => {
    const w = textWidth(text)
    const h = 14
    for (const [dx, dy, anchor] of candidates) {
      const x = labelLeft(ax + dx, w, anchor)
      const box = { x, y: ay + dy - 11, w, h }
      if (!hits(box) && box.x > 0 && box.x + w < size && box.y > 0 && box.y + h < size) {
        placed.push(box)
        labels.push(
          <text key={labels.length} x={x} y={ay + dy} fill={color}>
            {text}
          </text>
        )
        return
      }
    }
    const mark = MARKS[notes.length] ?? String(notes.length + 1)
    for (const [dx, dy] of [...candidates.map(([cx, cy]) => [cx, cy]), [0, 0]]) {
      const box = { x: ax + dx - 7, y: ay + dy - 11, w: 14, h: 14 }
      if (!hits(box) || (dx === 0 && dy === 0)) {
        placed.push(box)
        labels.push(
          <text
            key={labels.length}
            x={ax + dx}
            y={ay + dy}
            fill={color}
            textAnchor="middle"
            fontWeight={700}
          >
            {mark}
          </text>
        )
        break
      }
    }
    notes.push({ mark, text, color })
  }

  const vectorColor = (emphasis?: boolean) => (emphasis ? 'var(--accent)' : 'var(--foreground)')
  vectors.forEach((v) => {
    if (!v.label) return
    const [x1, y1, x2, y2] = [sx(v.from[0]), sy(v.from[1]), sx(v.to[0]), sy(v.to[1])]
    const mx = (x1 + x2) / 2
    const my = (y1 + y2) / 2
    const candidates = vectorLabelCandidates(x1, y1, x2, y2)
    placeLabel(mx, my, v.label, vectorColor(v.emphasis), candidates)
  })
  for (const p of points) {
    if (!p.label) continue
    placeLabel(sx(p.at[0]), sy(p.at[1]), p.label, 'var(--muted-foreground)', [
      [8, -8, 'start'],
      [8, 16, 'start'],
      [-8, -8, 'end'],
      [-8, 16, 'end'],
      [0, 22, 'middle'],
      [0, -12, 'middle'],
      [14, 4, 'start'],
      [-14, 4, 'end'],
    ])
  }

  return (
    <>
      <FigureSvg width={size} height={size} caption={figure.caption} maxWidth={size}>
        <defs>
          <ArrowMarker id={`${markerId}-fg`} color="var(--foreground)" />
          <ArrowMarker id={`${markerId}-accent`} color="var(--accent)" />
        </defs>
        {xTicks.map((tick) => (
          <g key={`x${tick}`}>
            <line
              x1={sx(tick)}
              x2={sx(tick)}
              y1={margin}
              y2={size - margin}
              stroke="var(--border)"
            />
            <text
              x={sx(tick)}
              y={size - margin + 16}
              textAnchor="middle"
              fill="var(--muted-foreground)"
              fontSize={11}
            >
              {formatNumber(tick)}
            </text>
          </g>
        ))}
        {yTicks.map((tick) => (
          <g key={`y${tick}`}>
            <line
              x1={margin}
              x2={size - margin}
              y1={sy(tick)}
              y2={sy(tick)}
              stroke="var(--border)"
            />
            <text
              x={margin - 6}
              y={sy(tick) + 4}
              textAnchor="end"
              fill="var(--muted-foreground)"
              fontSize={11}
            >
              {formatNumber(tick)}
            </text>
          </g>
        ))}
        {showYAxis && (
          <line
            x1={sx(0)}
            x2={sx(0)}
            y1={margin}
            y2={size - margin}
            stroke="var(--muted-foreground)"
            strokeWidth={0.8}
          />
        )}
        {showXAxis && (
          <line
            x1={margin}
            x2={size - margin}
            y1={sy(0)}
            y2={sy(0)}
            stroke="var(--muted-foreground)"
            strokeWidth={0.8}
          />
        )}
        {vectors.map((v, index) => (
          <line
            key={`v${index}`}
            x1={sx(v.from[0])}
            y1={sy(v.from[1])}
            x2={sx(v.to[0])}
            y2={sy(v.to[1])}
            stroke={vectorColor(v.emphasis)}
            strokeWidth={2}
            markerEnd={`url(#${markerId}-${v.emphasis ? 'accent' : 'fg'})`}
          />
        ))}
        {points.map((p, index) => (
          <circle
            key={`p${index}`}
            cx={sx(p.at[0])}
            cy={sy(p.at[1])}
            r={3.5}
            fill="var(--foreground)"
          />
        ))}
        {labels}
      </FigureSvg>
      {notes.length > 0 && (
        <FigureLegend
          items={notes.map((n) => ({ label: n.text, color: n.color, symbol: n.mark }))}
        />
      )}
      <FigureNote>{t('chat_figure_equal_scale')}</FigureNote>
    </>
  )
}
