import { useId, useRef } from 'react'
import type { QuriFigure } from '@quri/contracts/figure'
import { FigureCaptionIdContext } from './figure-caption-context'
import { FigureBars } from './figure-bars'
import { FigureFunctionPlot } from './figure-function-plot'
import { FigureGrid } from './figure-grid'
import { FigureStack } from './figure-stack'
import { FigureNeuralNetwork } from './figure-neural-network'
import { FigureSaveButton } from './figure-save-button'
import { FigureScatter } from './figure-scatter'
import { FigureSequence } from './figure-sequence'
import { FigureSteps } from './figure-steps'
import { FigureTree } from './figure-tree'
import { FigureVectors } from './figure-vectors'
import { useElementWidth } from './use-element-width'

function FigureBody({ figure, width }: Readonly<{ figure: QuriFigure; width: number }>) {
  switch (figure.kind) {
    case 'steps':
      return <FigureSteps figure={figure} />
    case 'function_plot':
      return <FigureFunctionPlot figure={figure} width={width} />
    case 'vectors':
      return <FigureVectors figure={figure} width={width} />
    case 'bars':
      return <FigureBars figure={figure} width={width} />
    case 'grid':
      return <FigureGrid figure={figure} width={width} />
    case 'neural_network':
      return <FigureNeuralNetwork figure={figure} width={width} />
    case 'stack':
      return <FigureStack figure={figure} width={width} />
    case 'tree':
      return <FigureTree figure={figure} width={width} />
    case 'scatter':
      return <FigureScatter figure={figure} width={width} />
    case 'sequence':
      return <FigureSequence figure={figure} width={width} />
    default:
      // 図の種類を足したときに、ここで描き忘れると型の検査で止まる
      return figure satisfies never
  }
}

/** ChatBot の回答に書かれた図の形式を描く。図の説明は図の下に出し、SVG の図では読み上げの名前にも使う。題の横のボタンで、図を画像として保存できる。 */
export function ChatFigure({
  figure,
  width: fixedWidth,
}: Readonly<{
  figure: QuriFigure
  /** 拡大・縮小して置く場所（スライドなど）では、見た目の幅を測ると拡大率で狂うので、描く幅を渡す */
  width?: number
}>) {
  const [ref, measuredWidth] = useElementWidth()
  const width = fixedWidth ?? measuredWidth
  const captionId = useId()
  const figureRef = useRef<HTMLElement>(null)
  return (
    <figure
      ref={figureRef}
      className="my-3 min-w-0 rounded-xl border border-border bg-card p-3.5"
      dir="auto"
    >
      <div className="mb-1.5 flex items-start justify-between gap-2">
        <div className="text-[13px] font-semibold">{figure.title}</div>
        <FigureSaveButton getFigure={() => figureRef.current} title={figure.title} />
      </div>
      <div ref={ref} className="min-w-0">
        <FigureCaptionIdContext.Provider value={captionId}>
          <FigureBody figure={figure} width={width} />
        </FigureCaptionIdContext.Provider>
      </div>
      <figcaption id={captionId} className="mt-2 text-xs text-muted-foreground">
        {figure.caption}
      </figcaption>
    </figure>
  )
}
