import type { QuriFigureTree, QuriFigureTreeNode } from '@quri/contracts/figure'
import { FigureSvg, TextLines } from './figure-parts'
import {
  ACCENT,
  BACKGROUND,
  BORDER,
  emphasisColor,
  FOREGROUND,
  MUTED,
  SOFT_ACCENT,
  SURFACE,
} from './figure-colors'
import { MIN_FIGURE_WIDTH, textWidth, wrapText } from './layout'

const nodeFill = (node: QuriFigureTreeNode) => (node.emphasis ? SOFT_ACCENT : SURFACE)
const nodeStroke = (node: QuriFigureTreeNode) => (node.emphasis ? ACCENT : BORDER)
const nodeColor = (node: QuriFigureTreeNode) => emphasisColor(node.emphasis)

type NestedBox = {
  node: QuriFigureTreeNode
  x: number
  y: number
  w: number
  h: number
  label: string[]
  detail: string[]
}

/** 入れ子の子の箱の幅の下限。これより狭くなるなら、子を横ではなく縦に並べる。 */
const MIN_NESTED_WIDTH = 80

const NESTED_PADDING = 12
const NESTED_GAP = 10

function nestedChildren(width: number, count: number) {
  const inner = width - NESTED_PADDING * 2
  const across = (inner - NESTED_GAP * (count - 1)) / count
  return across >= MIN_NESTED_WIDTH
    ? { childWidth: across, stacked: false }
    : { childWidth: inner, stacked: true }
}

/** 入れ子の箱。外側が広い概念で、子は親の箱の中に横に並べ、狭ければ縦に並べる。 */
function layoutNested(
  root: QuriFigureTreeNode,
  width: number
): { boxes: NestedBox[]; height: number } {
  const measure = (
    node: QuriFigureTreeNode,
    maxWidth: number
  ): { h: number; head: number; label: string[]; detail: string[]; childHeights: number[] } => {
    const label = wrapText(node.label, maxWidth - 20, 13)
    const detail = node.detail ? wrapText(node.detail, maxWidth - 20, 11) : []
    const head = 12 + label.length * 16 + detail.length * 14 + 6
    const children = node.children ?? []
    if (!children.length) return { h: head + 6, head, label, detail, childHeights: [] }
    const { childWidth, stacked } = nestedChildren(maxWidth, children.length)
    const childHeights = children.map((c) => measure(c, childWidth).h)
    const childrenHeight = stacked
      ? childHeights.reduce((sum, h) => sum + h, 0) + 10 * (children.length - 1)
      : Math.max(...childHeights)
    return { h: head + childrenHeight + 12, head, label, detail, childHeights }
  }
  const boxes: NestedBox[] = []
  const place = (node: QuriFigureTreeNode, x: number, y: number, w: number) => {
    const { h, head, label, detail, childHeights } = measure(node, w)
    boxes.push({ node, x, y, w, h, label, detail })
    const children = node.children ?? []
    if (!children.length) return
    const { childWidth, stacked } = nestedChildren(w, children.length)
    let top = y + head
    children.forEach((child, i) => {
      if (stacked) {
        place(child, x + NESTED_PADDING, top, childWidth)
        top += childHeights[i] + NESTED_GAP
      } else {
        place(child, x + NESTED_PADDING + i * (childWidth + NESTED_GAP), y + head, childWidth)
      }
    })
  }
  place(root, 1, 1, width - 2)
  return { boxes, height: boxes[0].h + 2 }
}

type TreeBox = {
  node: QuriFigureTreeNode
  depth: number
  x: number
  label: string[]
  detail: string[]
  h: number
  parent?: TreeBox
}

/** 分岐の木。葉を横に並べ、親は子の真ん中に置く。 */
function layoutBranches(root: QuriFigureTreeNode, width: number) {
  const boxes: TreeBox[] = []
  const leaves: TreeBox[] = []
  const walk = (node: QuriFigureTreeNode, depth: number, parent?: TreeBox) => {
    const box: TreeBox = { node, depth, x: 0, label: [], detail: [], h: 0, parent }
    boxes.push(box)
    const children = node.children ?? []
    children.forEach((child) => walk(child, depth + 1, box))
    if (!children.length) leaves.push(box)
  }
  walk(root, 0)
  const slot = width / leaves.length
  const nodeWidth = Math.min(slot - 10, 150)
  leaves.forEach((leaf, i) => (leaf.x = slot * (i + 0.5)))
  // 子の位置が決まってから親を置くため、深い順に並べ直す
  ;[...boxes]
    .sort((a, b) => b.depth - a.depth)
    .forEach((box) => {
      const children = boxes.filter((b) => b.parent === box)
      const [first, last] = [children[0], children.at(-1)]
      if (first && last) box.x = (first.x + last.x) / 2
    })
  boxes.forEach((box) => {
    box.label = wrapText(box.node.label, nodeWidth - 12, 12)
    box.detail = box.node.detail ? wrapText(box.node.detail, nodeWidth - 12, 11) : []
    box.h = 12 + box.label.length * 15 + box.detail.length * 13
  })
  const depth = Math.max(...boxes.map((b) => b.depth)) + 1
  const rowHeight = Math.max(...boxes.map((b) => b.h))
  const gapY = 46
  const top = (box: TreeBox) => 2 + box.depth * (rowHeight + gapY)
  return { boxes, nodeWidth, top, height: depth * rowHeight + (depth - 1) * gapY + 4 }
}

/** 木。包含関係は入れ子の箱で、分類・決定木・確率の木は上から下への分岐で描く。 */
export function FigureTree({
  figure,
  width: boxWidth,
}: Readonly<{ figure: QuriFigureTree; width: number }>) {
  const width = Math.max(MIN_FIGURE_WIDTH, boxWidth)
  if (figure.style === 'nested') {
    const { boxes, height } = layoutNested(figure.root, width)
    return (
      <FigureSvg width={width} height={height}>
        {boxes.map(({ node, x, y, w, h, label, detail }, i) => (
          <g key={`${i}-${node.label}`}>
            <rect
              x={x}
              y={y}
              width={w}
              height={h}
              rx={10}
              fill={nodeFill(node)}
              stroke={nodeStroke(node)}
              fillOpacity={0.7}
            />
            <TextLines
              lines={label}
              x={x + 12}
              y={y + 18}
              lineHeight={16}
              fontWeight={600}
              fill={nodeColor(node)}
            />
            <TextLines
              lines={detail}
              x={x + 12}
              y={y + 18 + label.length * 16}
              lineHeight={14}
              fontSize={11}
              fill={MUTED}
            />
          </g>
        ))}
      </FigureSvg>
    )
  }
  const { boxes, nodeWidth, top, height } = layoutBranches(figure.root, width)
  return (
    <FigureSvg width={width} height={height}>
      {boxes
        .filter((box) => box.parent)
        .map((box, i) => {
          const parent = box.parent!
          const x1 = parent.x
          const y1 = top(parent) + parent.h
          const x2 = box.x
          const y2 = top(box)
          const edgeLabel = box.node.edge_label
          const labelWidth = edgeLabel ? textWidth(edgeLabel, 11) + 8 : 0
          return (
            <g key={`${i}-${box.node.label}`}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={box.node.emphasis ? ACCENT : MUTED}
                strokeWidth={box.node.emphasis ? 2 : 1.2}
              />
              {edgeLabel && (
                <>
                  <rect
                    x={(x1 + x2) / 2 - labelWidth / 2}
                    y={(y1 + y2) / 2 - 9}
                    width={labelWidth}
                    height={16}
                    rx={4}
                    fill={BACKGROUND}
                  />
                  <text
                    x={(x1 + x2) / 2}
                    y={(y1 + y2) / 2 + 3}
                    textAnchor="middle"
                    fontSize={11}
                    fill={FOREGROUND}
                  >
                    {edgeLabel}
                  </text>
                </>
              )}
            </g>
          )
        })}
      {boxes.map((box, i) => (
        <g key={`${i}-${box.node.label}`}>
          <rect
            x={box.x - nodeWidth / 2}
            y={top(box)}
            width={nodeWidth}
            height={box.h}
            rx={8}
            fill={nodeFill(box.node)}
            stroke={nodeStroke(box.node)}
          />
          <TextLines
            lines={box.label}
            x={box.x}
            y={top(box) + 15}
            lineHeight={15}
            textAnchor="middle"
            fontWeight={600}
            fill={nodeColor(box.node)}
          />
          <TextLines
            lines={box.detail}
            x={box.x}
            y={top(box) + 15 + box.label.length * 15}
            lineHeight={13}
            textAnchor="middle"
            fontSize={11}
            fill={MUTED}
          />
        </g>
      ))}
    </FigureSvg>
  )
}
