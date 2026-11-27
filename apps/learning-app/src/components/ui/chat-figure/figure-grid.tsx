import { Fragment } from 'react'
import type { QuriFigureGrid, QuriFigureGridPanel } from '@quri/contracts/figure'
import { cn } from '@/lib/utils'

/** これより狭い場所では、表を縦に並べる。 */
const SIDE_BY_SIDE_MIN_WIDTH = 520

function GridTable({ panel }: Readonly<{ panel: QuriFigureGridPanel }>) {
  const highlighted = new Set((panel.highlight ?? []).map(([row, col]) => `${row},${col}`))
  const rowLabels = panel.row_labels ?? []
  const colLabels = panel.col_labels ?? []
  return (
    <div className="min-w-0 flex-1 basis-36">
      {panel.title && <div className="mb-1 text-xs font-semibold">{panel.title}</div>}
      {/* 列の多い表は、ページを横に広げず、表の中で横にスクロールさせる。保存する画像ではスクロールを外す */}
      <div className="overflow-x-auto" data-figure-scroll>
        <table className="w-full border-collapse text-xs" dir="ltr">
          {colLabels.length > 0 && (
            <thead>
              <tr>
                {rowLabels.length > 0 && <th />}
                {colLabels.map((label, col) => (
                  <th
                    key={`${col}-${label}`}
                    scope="col"
                    className="p-1.5 text-center font-semibold text-muted-foreground"
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {panel.cells.map((row, rowIndex) => (
              // 行と列は図の形式に書かれた順に並べるだけで、並べ替えや追加は起きない
              <tr key={`${rowIndex}-${row.join(',')}`}>
                {rowLabels.length > 0 && (
                  <th
                    scope="row"
                    className="whitespace-nowrap p-1.5 text-center font-semibold text-muted-foreground"
                  >
                    {rowLabels[rowIndex] ?? ''}
                  </th>
                )}
                {row.map((cell, col) => {
                  const at = `${rowIndex},${col}`
                  const isHighlighted = highlighted.has(at)
                  return (
                    <td
                      key={at}
                      data-highlight={isHighlighted}
                      className={cn(
                        'border border-border px-1.5 py-2.5 text-center',
                        isHighlighted &&
                          'border-2 border-accent bg-accent/12 font-semibold text-accent'
                      )}
                    >
                      {cell}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/** マス目。前と後の表は、矢印でつないで並べる。 */
export function FigureGrid({ figure, width }: Readonly<{ figure: QuriFigureGrid; width: number }>) {
  const vertical = figure.panels.length > 2 || width < SIDE_BY_SIDE_MIN_WIDTH
  return (
    // 矢印は左から右を指すので、右から左へ書く回答の中でも表を左から右へ並べる
    <div
      className={cn('flex gap-2', vertical ? 'flex-col items-stretch' : 'flex-wrap items-center')}
      dir="ltr"
    >
      {figure.panels.map((panel, index) => (
        <Fragment key={panel.title ?? index}>
          {index > 0 && (
            <div aria-hidden className="text-center text-xl text-muted-foreground">
              {vertical ? '↓' : '→'}
            </div>
          )}
          <GridTable panel={panel} />
        </Fragment>
      ))}
    </div>
  )
}
