import { useContext, type ReactNode, type SVGProps } from 'react'
import { FigureCaptionIdContext } from './figure-caption-context'
import { FOREGROUND, type SeriesStyle } from './figure-colors'

/** 折り返した文字を、1 行目の y から行の高さずつ下へ並べる。 */
export function TextLines({
  lines,
  y,
  lineHeight,
  ...props
}: Readonly<
  { lines: string[]; y: number; lineHeight: number } & Omit<SVGProps<SVGTextElement>, 'y'>
>) {
  return lines.map((line, k) => (
    // 同じ文字の行が続くこともあるので、何行目かも key に含める
    <text key={`${k}-${line}`} y={y + k * lineHeight} {...props}>
      {line}
    </text>
  ))
}

/** 図の下に添える補足（縮尺や記号の意味）。 */
export function FigureNote({ children }: Readonly<{ children: ReactNode }>) {
  return <p className="mt-1.5 text-xs text-muted-foreground">{children}</p>
}

/** 線や点の集まりの凡例。 */
export function FigureLegend({
  items,
}: Readonly<{
  items: (SeriesStyle & { label: string; symbol?: string })[]
}>) {
  return (
    <ul className="mt-1 flex flex-wrap gap-x-3.5 gap-y-1 text-xs">
      {items.map((item, index) => (
        <li key={`${index}-${item.label}`} className="inline-flex items-center gap-1.5">
          {item.symbol ? (
            <span aria-hidden style={{ color: item.color }}>
              {item.symbol}
            </span>
          ) : (
            <svg aria-hidden width={16} height={4}>
              <line
                x1={0}
                x2={16}
                y1={2}
                y2={2}
                stroke={item.color}
                strokeWidth={2}
                strokeDasharray={item.dash}
              />
            </svg>
          )}
          {item.label}
        </li>
      ))}
    </ul>
  )
}

/** 矢印の先。id は同じ画面の別の図とぶつからないように、useMarkerId で作る。 */
export function ArrowMarker({ id, color }: Readonly<{ id: string; color: string }>) {
  return (
    <marker
      id={id}
      viewBox="0 0 10 10"
      refX={9}
      refY={5}
      markerWidth={7}
      markerHeight={7}
      orient="auto-start-reverse"
    >
      <path d="M0,0 L10,5 L0,10 z" fill={color} />
    </marker>
  )
}

/** 図の説明を名前に持つ画像。配置を左から右で計算しているので、アラビア語の回答の中でも向きを固定する。 */
export function FigureSvg({
  width,
  height,
  children,
  maxWidth,
}: Readonly<{
  width: number
  height: number
  children: ReactNode
  maxWidth?: number
}>) {
  const captionId = useContext(FigureCaptionIdContext)
  return (
    <svg
      role="img"
      aria-labelledby={captionId}
      direction="ltr"
      viewBox={`0 0 ${width} ${height}`}
      className="mx-auto block h-auto w-full overflow-visible"
      style={maxWidth ? { maxWidth } : undefined}
      fontSize={12}
      fill={FOREGROUND}
    >
      {children}
    </svg>
  )
}
