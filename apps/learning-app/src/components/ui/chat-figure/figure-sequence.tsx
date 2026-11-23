import type { QuriFigureSequence } from '@quri/contracts/figure'
import { ArrowMarker, FigureSvg } from './figure-parts'
import { useMarkerId } from './use-marker-id'
import { MIN_FIGURE_WIDTH, textWidth, wrapText } from './layout'
import { ACCENT, BORDER, emphasisColor, FOREGROUND, SURFACE } from './figure-colors'

/** やりとりの順番。登場する側を横に並べ、上から下へ時間が進む。 */
export function FigureSequence({
  figure,
  width: boxWidth,
}: Readonly<{
  figure: QuriFigureSequence
  width: number
}>) {
  const markerId = useMarkerId()
  const actors = figure.actors
  const messages = figure.messages
  const width = Math.max(MIN_FIGURE_WIDTH, boxWidth)
  const columnWidth = width / actors.length
  const ax = (i: number) => columnWidth * (i + 0.5)
  const heads = actors.map((actor) => wrapText(actor, columnWidth - 8, 12))
  const headHeight = 22 + Math.max(...heads.map((lines) => lines.length)) * 14
  // 自分宛てのメッセージは、図の端までの余白が広い側に描く
  const loopsLeft = (i: number) => ax(i) > width / 2
  // メッセージごとに、ラベルの行数に合わせた高さを取る
  const labels = messages.map((m) =>
    m.from === m.to
      ? wrapText(
          m.label,
          Math.min(columnWidth * 1.3, (loopsLeft(m.from) ? ax(m.from) : width - ax(m.from)) - 44),
          11
        )
      : wrapText(
          m.label,
          Math.max(Math.abs(ax(m.to) - ax(m.from)) - 10, Math.min(columnWidth * 1.5, width - 20)),
          11
        )
  )
  const heights = messages.map((m, k) =>
    m.from === m.to ? Math.max(36, labels[k].length * 13 + 18) : 22 + labels[k].length * 13
  )
  const height = headHeight + 12 + heights.reduce((sum, h) => sum + h, 0) + 10
  const tops: number[] = []
  heights.reduce((top, h) => {
    tops.push(top)
    return top + h
  }, headHeight + 12)

  return (
    <FigureSvg width={width} height={height}>
      <defs>
        <ArrowMarker id={`${markerId}-fg`} color={FOREGROUND} />
        <ArrowMarker id={`${markerId}-accent`} color={ACCENT} />
      </defs>
      {actors.map((_, i) => {
        const lines = heads[i]
        const actorWidth = Math.min(
          columnWidth - 8,
          Math.max(...lines.map((line) => textWidth(line))) + 20
        )
        return (
          <g key={`a${i}`}>
            <rect
              x={ax(i) - actorWidth / 2}
              y={2}
              width={actorWidth}
              height={headHeight - 8}
              rx={8}
              fill={SURFACE}
              stroke={BORDER}
            />
            {lines.map((line, k) => (
              <text key={k} x={ax(i)} y={20 + k * 14} textAnchor="middle" fontWeight={600}>
                {line}
              </text>
            ))}
            <line
              x1={ax(i)}
              x2={ax(i)}
              y1={headHeight - 6}
              y2={height - 4}
              stroke={BORDER}
              strokeDasharray="4 4"
            />
          </g>
        )
      })}
      {messages.map((message, k) => {
        const color = emphasisColor(message.emphasis)
        const marker = `url(#${markerId}-${message.emphasis ? 'accent' : 'fg'})`
        const { from, to } = message
        if (from === to) {
          const y = tops[k] + 8
          const side = loopsLeft(from) ? -1 : 1
          return (
            <g key={`m${k}`}>
              <path
                d={`M${ax(from)},${y} h${26 * side} v14 h${-24 * side}`}
                fill="none"
                stroke={color}
                strokeWidth={1.5}
                strokeDasharray={message.reply ? '5 4' : undefined}
                markerEnd={marker}
              />
              {labels[k].map((line, j) => (
                <text
                  key={j}
                  x={ax(from) + 32 * side}
                  y={y + 4 + j * 13}
                  textAnchor={side < 0 ? 'end' : undefined}
                  fontSize={11}
                  fill={color}
                >
                  {line}
                </text>
              ))}
            </g>
          )
        }
        const y = tops[k] + heights[k] - 8
        return (
          <g key={`m${k}`}>
            <line
              x1={ax(from)}
              y1={y}
              x2={ax(to) + (to > from ? -3 : 3)}
              y2={y}
              stroke={color}
              strokeWidth={1.5}
              strokeDasharray={message.reply ? '5 4' : undefined}
              markerEnd={marker}
            />
            {labels[k].map((line, j) => (
              <text
                key={j}
                x={(ax(from) + ax(to)) / 2}
                y={y - 6 - (labels[k].length - 1 - j) * 13}
                textAnchor="middle"
                fontSize={11}
                fill={color}
              >
                {line}
              </text>
            ))}
          </g>
        )
      })}
    </FigureSvg>
  )
}
