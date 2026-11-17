import { useId } from 'react'
import type { QuriFigure } from '@quri/contracts/figure'
import { FigureCaptionIdContext } from './figure-caption-context'
import { FigureBars } from './figure-bars'
import { FigureFunctionPlot } from './figure-function-plot'
import { FigureGrid } from './figure-grid'
import { FigureLayers } from './figure-layers'
import { FigureNetwork } from './figure-network'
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
    case 'network':
      return <FigureNetwork figure={figure} width={width} />
    case 'layers':
      return <FigureLayers figure={figure} width={width} />
    case 'tree':
      return <FigureTree figure={figure} width={width} />
    case 'scatter':
      return <FigureScatter figure={figure} width={width} />
    case 'sequence':
      return <FigureSequence figure={figure} width={width} />
  }
}

/**
 * ChatBot の回答に書かれた図の形式を描く。見た目はアプリが決め、色は色の変数だけを使う。
 * 図の説明（caption）は図の下に表示し、SVG で描く図では読み上げの名前にも使う。
 */
export function ChatFigure({ figure }: Readonly<{ figure: QuriFigure }>) {
  const [ref, width] = useElementWidth<HTMLDivElement>()
  const captionId = useId()
  return (
    <figure className="my-3 min-w-0 rounded-xl border border-border bg-card p-3.5" dir="auto">
      {figure.title && <div className="mb-1.5 text-[13px] font-semibold">{figure.title}</div>}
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
