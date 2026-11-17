import type { QuriFigureNetwork } from '@quri/contracts/figure'
import { useTranslation } from '@/i18n/messages'
import { FigureNote, FigureSvg } from './figure-parts'
import { textWidth, wrapText } from './layout'
import { connection, countConnections, SHARED_COLORS } from './network-layout'

/** ネットワーク。層ごとのニューロンの数とつなぎ方だけから、丸と線の配置を計算する。 */
export function FigureNetwork({
  figure,
  width: boxWidth,
}: {
  figure: QuriFigureNetwork
  width: number
}) {
  const t = useTranslation()
  const panels = figure.panels
  const panelWidth = Math.max(150, boxWidth / panels.length)
  const maxLayers = Math.max(...panels.map((p) => p.layers.length))
  const titles = panels.map((p) => (p.title ? wrapText(p.title, panelWidth - 20, 12) : []))
  const titleHeight = 14 * Math.max(0, Math.max(...titles.map((lines) => lines.length)) - 1)
  const height = 40 + titleHeight + 78 * (maxLayers - 1) + 44
  const anyShared = panels.some((p) => p.connect === 'local' && p.shared)
  const anyDropped = panels.some((p) => (p.dropped ?? []).length > 0)

  return (
    <>
      <FigureSvg width={panelWidth * panels.length} height={height} caption={figure.caption}>
        {panels.map((panel, pi) => {
          const layers = panel.layers
          const left0 = pi * panelWidth
          const labels = panel.layer_labels ?? []
          const labelWidth = labels.length
            ? Math.min(Math.max(...labels.map((l) => textWidth(l, 11))), panelWidth * 0.3) + 12
            : 0
          const left = left0 + Math.max(34, labelWidth + 20)
          const right = left0 + panelWidth - 34
          const maxNeurons = Math.max(...layers)
          const step = (right - left) / Math.max(maxNeurons - 1, 1)
          const radius = Math.min(12, step * 0.36)
          const ly = (j: number) =>
            height - 44 - (j * (height - 84 - titleHeight)) / Math.max(layers.length - 1, 1)
          const px = (i: number, n: number) => (left + right) / 2 + (i - (n - 1) / 2) * step
          const dropped = new Set((panel.dropped ?? []).map(([l, n]) => `${l},${n}`))
          const shared = panel.connect === 'local' && panel.shared
          const lines = []
          for (let j = 0; j < layers.length - 1; j++) {
            for (let o = 0; o < layers[j + 1]; o++) {
              for (let i = 0; i < layers[j]; i++) {
                if (dropped.has(`${j},${i}`) || dropped.has(`${j + 1},${o}`)) continue
                const { draw, offset } = connection(panel, j, i, o)
                if (!draw) continue
                lines.push(
                  <line
                    key={`${j}-${i}-${o}`}
                    x1={px(i, layers[j])}
                    y1={ly(j) - radius}
                    x2={px(o, layers[j + 1])}
                    y2={ly(j + 1) + radius}
                    stroke={
                      shared
                        ? SHARED_COLORS[offset % SHARED_COLORS.length]
                        : 'var(--muted-foreground)'
                    }
                    strokeWidth={shared ? 1.8 : 1}
                    opacity={panel.connect === 'local' ? 1 : 0.55}
                  />
                )
              }
            }
          }
          return (
            <g key={pi}>
              {pi > 0 && (
                <line x1={left0} x2={left0} y1={30} y2={height - 20} stroke="var(--border)" />
              )}
              {titles[pi].map((line, k) => (
                <text
                  key={k}
                  x={left0 + panelWidth / 2}
                  y={18 + k * 14}
                  textAnchor="middle"
                  fontWeight={600}
                >
                  {line}
                </text>
              ))}
              {lines}
              {layers.map((n, j) => (
                <g key={j}>
                  {Array.from({ length: n }, (_, i) => {
                    const isDropped = dropped.has(`${j},${i}`)
                    const cx = px(i, n)
                    const cy = ly(j)
                    const d = radius * 0.6
                    return (
                      <g key={i}>
                        <circle
                          cx={cx}
                          cy={cy}
                          r={radius}
                          fill="var(--background)"
                          stroke={isDropped ? 'var(--muted-foreground)' : 'var(--foreground)'}
                          strokeDasharray={isDropped ? '3 2' : undefined}
                        />
                        {isDropped && (
                          <path
                            d={`M${cx - d},${cy - d}L${cx + d},${cy + d}M${cx - d},${cy + d}L${cx + d},${cy - d}`}
                            stroke="var(--destructive)"
                            strokeWidth={1.5}
                          />
                        )}
                      </g>
                    )
                  })}
                  {labels[j] && (
                    <text x={left0 + 4} y={ly(j) + 4} fill="var(--muted-foreground)" fontSize={11}>
                      {labels[j]}
                    </text>
                  )}
                </g>
              ))}
              <text
                x={left0 + panelWidth / 2}
                y={height - 10}
                textAnchor="middle"
                fill="var(--muted-foreground)"
              >
                {t('chat_figure_line_count', { count: countConnections(panel) })}
              </text>
            </g>
          )
        })}
      </FigureSvg>
      {(anyShared || anyDropped) && (
        <FigureNote>
          {[
            anyShared && t('chat_figure_shared_weights'),
            anyDropped && t('chat_figure_dropped_neurons'),
          ]
            .filter(Boolean)
            .join(' / ')}
        </FigureNote>
      )}
    </>
  )
}
