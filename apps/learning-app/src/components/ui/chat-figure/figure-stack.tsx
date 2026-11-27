import type { QuriFigureStack } from '@quri/contracts/figure'
import { ArrowMarker, FigureSvg, TextLines } from './figure-parts'
import { useMarkerId } from './use-marker-id'
import {
  ACCENT,
  BORDER,
  emphasisColor,
  FOREGROUND,
  MUTED,
  SECONDARY_LINE,
  SOFT_ACCENT,
  SURFACE,
} from './figure-colors'
import { MIN_FIGURE_WIDTH, textWidth, wrapText } from './layout'

const GAP = 22

/** 縦に積んだ箱。direction が up なら下から上、down なら上から下へ進む。残差などの横の流れは右側に描く。 */
export function FigureStack({
  figure,
  width: boxWidth,
}: Readonly<{
  figure: QuriFigureStack
  width: number
}>) {
  const markerId = useMarkerId()
  const blocks = figure.blocks
  // 範囲外を指す横の流れは、読み取る関数ではじいている
  const skips = figure.skips ?? []
  const width = Math.max(MIN_FIGURE_WIDTH, boxWidth)
  const skipLabelWidth = Math.min(
    width * 0.3,
    Math.max(0, ...skips.map((s) => textWidth(s.label ?? '', 11)))
  )
  const skipWidth = skips.length ? 20 + 14 * skips.length + skipLabelWidth : 0
  // 範囲外を指すくり返しも、読み取る関数ではじいている
  const repeat = figure.repeat
  const repeatLabelWidth = repeat ? Math.min(width * 0.2, textWidth(repeat.label, 12)) : 0
  const repeatLines = repeat ? wrapText(repeat.label, repeatLabelWidth, 12) : []
  // くり返しは左側に括弧で描き、横の流れ（右側）と交わらないようにする
  const x0 = 8 + (repeat ? repeatLabelWidth + 16 : 0)
  const x1 = width - skipWidth - 8
  const inner = x1 - x0 - 16
  const titleLines = blocks.map((b) => wrapText(b.label, inner, 13))
  const detailLines = blocks.map((b) => (b.detail ? wrapText(b.detail, inner, 11) : []))
  const heights = blocks.map(
    (_, i) => 14 + titleLines[i].length * 16 + detailLines[i].length * 14 + 6
  )
  const height = heights.reduce((sum, h) => sum + h, 0) + GAP * (blocks.length - 1) + 20
  const down = figure.direction === 'down'
  // up では i = 0 が一番下、down では一番上
  const tops: number[] = []
  let y = down ? 10 : height - 10
  heights.forEach((h) => {
    tops.push(down ? y : y - h)
    y += down ? h + GAP : -(h + GAP)
  })
  const bottom = (i: number) => tops[i] + heights[i]
  const centerY = (i: number) => tops[i] + heights[i] / 2
  // 重ねる範囲の上端と下端。向きによって from と to のどちらが上になるかが変わる
  const repeatSpan = repeat && {
    top: Math.min(tops[repeat.from], tops[repeat.to]),
    bottom: Math.max(bottom(repeat.from), bottom(repeat.to)),
  }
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
    <FigureSvg width={width} height={height}>
      <defs>
        <ArrowMarker id={`${markerId}-flow`} color={MUTED} />
        <ArrowMarker id={`${markerId}-skip`} color={SECONDARY_LINE} />
      </defs>
      {blocks.map((block, i) => {
        const top = tops[i]
        return (
          <g key={`${i}-${block.label}`}>
            <rect
              x={x0}
              y={top}
              width={x1 - x0}
              height={heights[i]}
              rx={8}
              fill={block.emphasis ? SOFT_ACCENT : SURFACE}
              stroke={block.emphasis ? ACCENT : BORDER}
            />
            <TextLines
              lines={titleLines[i]}
              x={(x0 + x1) / 2}
              y={top + 19}
              lineHeight={16}
              textAnchor="middle"
              fontWeight={600}
              fontSize={13}
              fill={emphasisColor(block.emphasis)}
            />
            <TextLines
              lines={detailLines[i]}
              x={(x0 + x1) / 2}
              y={top + 19 + titleLines[i].length * 16}
              lineHeight={14}
              textAnchor="middle"
              fontSize={11}
              fill={MUTED}
            />
            {i < blocks.length - 1 && (
              <line
                x1={(x0 + x1) / 2}
                y1={down ? bottom(i) : top}
                x2={(x0 + x1) / 2}
                y2={down ? bottom(i) + GAP - 2 : top - GAP + 2}
                stroke={MUTED}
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
            key={`${k}-${skip.from}-${skip.to}`}
            d={`M${x1},${centerY(skip.from)} H${x} V${centerY(skip.to)} H${x1 + 2}`}
            fill="none"
            stroke={SECONDARY_LINE}
            strokeWidth={1.5}
            markerEnd={`url(#${markerId}-skip)`}
          />
        )
      })}
      {repeatSpan && (
        <g>
          <path
            d={`M${x0 - 3},${repeatSpan.top} H${x0 - 9} V${repeatSpan.bottom} H${x0 - 3}`}
            fill="none"
            stroke={ACCENT}
            strokeWidth={1.5}
          />
          <TextLines
            lines={repeatLines}
            x={x0 - 13}
            y={(repeatSpan.top + repeatSpan.bottom) / 2 + 4 - ((repeatLines.length - 1) / 2) * 15}
            lineHeight={15}
            textAnchor="end"
            fontWeight={600}
            fontSize={12}
            fill={ACCENT}
          />
        </g>
      )}
      {placedLabels.map(({ lines, top }, k) =>
        lines.map((line, j) => (
          <text key={`l${k}-${j}`} x={labelX} y={top + 4 + j * 14} fill={FOREGROUND} fontSize={11}>
            {line}
          </text>
        ))
      )}
    </FigureSvg>
  )
}
