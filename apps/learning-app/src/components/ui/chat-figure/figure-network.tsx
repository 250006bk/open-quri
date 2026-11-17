import type { QuriFigureNetwork } from '@quri/contracts/figure'
import { useTranslation } from '@/i18n/messages'
import { FigureNote, FigureSvg } from './figure-parts'
import { textWidth, wrapText } from './layout'
import { listConnections, neuronKey, SHARED_COLORS } from './network-layout'

type Panel = QuriFigureNetwork['panels'][number]

/** パネル 1 枚の置き場所。left はパネルの左端、height は図全体の高さ。 */
type PanelFrame = Readonly<{
  left: number
  width: number
  height: number
  titleLines: string[]
  titleHeight: number
}>

function Neuron({
  cx,
  cy,
  radius,
  dropped,
}: Readonly<{ cx: number; cy: number; radius: number; dropped: boolean }>) {
  const d = radius * 0.6
  return (
    <g>
      <circle
        cx={cx}
        cy={cy}
        r={radius}
        fill="var(--background)"
        stroke={dropped ? 'var(--muted-foreground)' : 'var(--foreground)'}
        strokeDasharray={dropped ? '3 2' : undefined}
      />
      {dropped && (
        <path
          d={`M${cx - d},${cy - d}L${cx + d},${cy + d}M${cx - d},${cy + d}L${cx + d},${cy - d}`}
          stroke="var(--destructive)"
          strokeWidth={1.5}
        />
      )}
    </g>
  )
}

/** パネル 1 枚。層ごとのニューロンを横に並べ、下の層から上の層へ線を引く。 */
function NetworkPanel({ panel, frame }: Readonly<{ panel: Panel; frame: PanelFrame }>) {
  const t = useTranslation()
  const { left: left0, width, height, titleLines, titleHeight } = frame
  const layers = panel.layers
  const labels = panel.layer_labels ?? []
  const labelWidth = labels.length
    ? Math.min(Math.max(...labels.map((l) => textWidth(l, 11))), width * 0.3) + 12
    : 0
  const left = left0 + Math.max(34, labelWidth + 20)
  const right = left0 + width - 34
  const step = (right - left) / Math.max(Math.max(...layers) - 1, 1)
  const radius = Math.min(12, step * 0.36)
  const ly = (j: number) =>
    height - 44 - (j * (height - 84 - titleHeight)) / Math.max(layers.length - 1, 1)
  const px = (i: number, n: number) => (left + right) / 2 + (i - (n - 1) / 2) * step
  const dropped = new Set((panel.dropped ?? []).map(([l, n]) => neuronKey(l, n)))
  const shared = panel.connect === 'local' && !!panel.shared
  const connections = listConnections(panel)

  return (
    <g>
      {left0 > 0 && <line x1={left0} x2={left0} y1={30} y2={height - 20} stroke="var(--border)" />}
      {titleLines.map((line, k) => (
        <text
          key={line + k}
          x={left0 + width / 2}
          y={18 + k * 14}
          textAnchor="middle"
          fontWeight={600}
        >
          {line}
        </text>
      ))}
      {connections.map(({ layer, from, to, offset }) => (
        <line
          key={`${layer}-${from}-${to}`}
          x1={px(from, layers[layer])}
          y1={ly(layer) - radius}
          x2={px(to, layers[layer + 1])}
          y2={ly(layer + 1) + radius}
          stroke={shared ? SHARED_COLORS[offset % SHARED_COLORS.length] : 'var(--muted-foreground)'}
          strokeWidth={shared ? 1.8 : 1}
          opacity={panel.connect === 'local' ? 1 : 0.55}
        />
      ))}
      {layers.flatMap((n, j) =>
        Array.from({ length: n }, (_, i) => (
          <Neuron
            key={neuronKey(j, i)}
            cx={px(i, n)}
            cy={ly(j)}
            radius={radius}
            dropped={dropped.has(neuronKey(j, i))}
          />
        ))
      )}
      {labels.map(
        (label, j) =>
          label && (
            <text
              key={neuronKey(j, -1)}
              x={left0 + 4}
              y={ly(j) + 4}
              fill="var(--muted-foreground)"
              fontSize={11}
            >
              {label}
            </text>
          )
      )}
      <text
        x={left0 + width / 2}
        y={height - 10}
        textAnchor="middle"
        fill="var(--muted-foreground)"
      >
        {t('chat_figure_line_count', { count: connections.length })}
      </text>
    </g>
  )
}

/** ネットワーク。層ごとのニューロンの数とつなぎ方だけから、丸と線の配置を計算する。 */
export function FigureNetwork({
  figure,
  width: boxWidth,
}: Readonly<{
  figure: QuriFigureNetwork
  width: number
}>) {
  const t = useTranslation()
  const panels = figure.panels
  const panelWidth = Math.max(150, boxWidth / panels.length)
  const maxLayers = Math.max(...panels.map((p) => p.layers.length))
  const titles = panels.map((p) => (p.title ? wrapText(p.title, panelWidth - 20, 12) : []))
  const titleHeight = 14 * Math.max(0, Math.max(...titles.map((lines) => lines.length)) - 1)
  const height = 40 + titleHeight + 78 * (maxLayers - 1) + 44
  const notes = [
    panels.some((p) => p.connect === 'local' && p.shared) && t('chat_figure_shared_weights'),
    panels.some((p) => (p.dropped ?? []).length > 0) && t('chat_figure_dropped_neurons'),
  ].filter(Boolean)

  return (
    <>
      <FigureSvg width={panelWidth * panels.length} height={height} caption={figure.caption}>
        {panels.map((panel, pi) => (
          <NetworkPanel
            // パネルは図の形式に書かれた順に並べるだけで、並べ替えや追加は起きない
            key={pi}
            panel={panel}
            frame={{
              left: pi * panelWidth,
              width: panelWidth,
              height,
              titleLines: titles[pi],
              titleHeight,
            }}
          />
        ))}
      </FigureSvg>
      {notes.length > 0 && <FigureNote>{notes.join(' / ')}</FigureNote>}
    </>
  )
}
