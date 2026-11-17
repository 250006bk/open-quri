import { useId } from 'react'
import type { QuriFigureLayers } from '@quri/contracts/figure'
import { ArrowMarker, FigureSvg } from './figure-parts'
import { SECONDARY_COLOR, textWidth, wrapText } from './layout'

const GAP = 22

/** ブロックの並び。下が入力、上が出力。残差などの横の流れは右側に描く。 */
export function FigureLayers({
  figure,
  width: boxWidth,
}: Readonly<{
  figure: QuriFigureLayers
  width: number
}>) {
  const markerId = useId().replaceAll(':', '')
  const blocks = figure.blocks
  const skips = (figure.skips ?? []).filter((s) => s.from < blocks.length && s.to < blocks.length)
  const width = Math.max(300, boxWidth)
  const skipLabelWidth = Math.min(
    width * 0.3,
    Math.max(0, ...skips.map((s) => textWidth(s.label ?? '', 11)))
  )
  const skipWidth = skips.length ? 20 + 14 * skips.length + skipLabelWidth : 0
  const x0 = 8
  const x1 = width - skipWidth - 8
  const inner = x1 - x0 - 16
  const titleLines = blocks.map((b) => wrapText(b.label, inner, 13))
  const detailLines = blocks.map((b) => (b.detail ? wrapText(b.detail, inner, 11) : []))
  const heights = blocks.map(
    (_, i) => 14 + titleLines[i].length * 16 + detailLines[i].length * 14 + 6
  )
  const height = heights.reduce((sum, h) => sum + h, 0) + GAP * (blocks.length - 1) + 20
  // i = 0 が一番下
  const tops: number[] = []
  let y = height - 10
  heights.forEach((h) => {
    y -= h
    tops.push(y)
    y -= GAP
  })
  const centerY = (i: number) => tops[i] + heights[i] / 2
  // 同じ名前の横の流れ（残差が何本もあるときなど）は、名前を 1 回だけ書く
  const skipLabels = new Map<string, number>()
  skips.forEach((s) => {
    if (s.label && !skipLabels.has(s.label))
      skipLabels.set(s.label, (centerY(s.from) + centerY(s.to)) / 2)
  })
  const labelX = x1 + 12 + skips.length * 14 + 4
  // 名前が重ならないように、上から順に前の名前の下へずらして置く
  const placedLabels = [...skipLabels.entries()]
    .sort((a, b) => a[1] - b[1])
    .reduce<{ lines: string[]; top: number }[]>((placed, [label, middle]) => {
      const lines = wrapText(label, skipLabelWidth, 11)
      const previous = placed.at(-1)
      const previousBottom = previous ? previous.top + previous.lines.length * 14 : -Infinity
      return [
        ...placed,
        { lines, top: Math.max(middle - (lines.length - 1) * 7, previousBottom + 6) },
      ]
    }, [])

  return (
    <FigureSvg width={width} height={height} caption={figure.caption}>
      <defs>
        <ArrowMarker id={`${markerId}-flow`} color="var(--muted-foreground)" />
        <ArrowMarker id={`${markerId}-skip`} color={SECONDARY_COLOR} />
      </defs>
      {blocks.map((block, i) => {
        const top = tops[i]
        return (
          <g key={i}>
            <rect
              x={x0}
              y={top}
              width={x1 - x0}
              height={heights[i]}
              rx={8}
              fill={
                block.emphasis
                  ? 'color-mix(in oklch, var(--accent) 12%, transparent)'
                  : 'var(--secondary)'
              }
              stroke={block.emphasis ? 'var(--accent)' : 'var(--border)'}
            />
            {titleLines[i].map((line, k) => (
              <text
                key={`t${k}`}
                x={(x0 + x1) / 2}
                y={top + 19 + k * 16}
                textAnchor="middle"
                fontWeight={600}
                fontSize={13}
                fill={block.emphasis ? 'var(--accent)' : 'var(--foreground)'}
              >
                {line}
              </text>
            ))}
            {detailLines[i].map((line, k) => (
              <text
                key={`d${k}`}
                x={(x0 + x1) / 2}
                y={top + 19 + titleLines[i].length * 16 + k * 14}
                textAnchor="middle"
                fontSize={11}
                fill="var(--muted-foreground)"
              >
                {line}
              </text>
            ))}
            {i < blocks.length - 1 && (
              <line
                x1={(x0 + x1) / 2}
                y1={top}
                x2={(x0 + x1) / 2}
                y2={top - GAP + 2}
                stroke="var(--muted-foreground)"
                markerEnd={`url(#${markerId}-flow)`}
              />
            )}
          </g>
        )
      })}
      {skips.map((skip, k) => {
        const x = x1 + 12 + k * 14
        return (
          <path
            key={`s${k}`}
            d={`M${x1},${centerY(skip.from)} H${x} V${centerY(skip.to)} H${x1 + 2}`}
            fill="none"
            stroke={SECONDARY_COLOR}
            strokeWidth={1.5}
            markerEnd={`url(#${markerId}-skip)`}
          />
        )
      })}
      {placedLabels.map(({ lines, top }, k) =>
        lines.map((line, j) => (
          <text
            key={`l${k}-${j}`}
            x={labelX}
            y={top + 4 + j * 14}
            fill={SECONDARY_COLOR}
            fontSize={11}
          >
            {line}
          </text>
        ))
      )}
    </FigureSvg>
  )
}
