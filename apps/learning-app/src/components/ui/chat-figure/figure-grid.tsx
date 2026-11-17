import type { QuriFigureGrid, QuriFigureGridPanel } from '@quri/contracts/figure'
import { cn } from '@/lib/utils'

type Table = Omit<QuriFigureGridPanel, 'title'> & { title?: string }

function GridTable({ table }: Readonly<{ table: Table }>) {
  const highlighted = new Set((table.highlight ?? []).map(([row, col]) => `${row},${col}`))
  const rowLabels = table.row_labels ?? []
  const colLabels = table.col_labels ?? []
  return (
    <div className="min-w-0 flex-1 basis-36">
      {table.title && <div className="mb-1 text-xs font-semibold">{table.title}</div>}
      <table className="w-full border-collapse text-xs" dir="ltr">
        {colLabels.length > 0 && (
          <thead>
            <tr>
              {rowLabels.length > 0 && <th />}
              {colLabels.map((label, col) => (
                <th
                  key={col}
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
          {table.cells.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {rowLabels.length > 0 && (
                <th scope="row" className="p-1.5 text-center font-semibold text-muted-foreground">
                  {rowLabels[rowIndex] ?? ''}
                </th>
              )}
              {row.map((cell, col) => {
                const isHighlighted = highlighted.has(`${rowIndex},${col}`)
                return (
                  <td
                    key={col}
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
  )
}

/** マス目。変形の前と後は、表を矢印でつないで並べる。 */
export function FigureGrid({ figure, width }: Readonly<{ figure: QuriFigureGrid; width: number }>) {
  // 1 枚のときは図の題が表の題を兼ねるので、表には題を出さない
  if (!('panels' in figure)) return <GridTable table={{ ...figure, title: undefined }} />
  const vertical = figure.panels.length > 2 || width < 520
  return (
    <div
      className={cn('flex gap-2', vertical ? 'flex-col items-stretch' : 'flex-wrap items-center')}
    >
      {figure.panels.map((panel, index) => (
        <div key={index} className={cn('contents')}>
          {index > 0 && (
            <div aria-hidden className="text-center text-xl text-muted-foreground">
              {vertical ? '↓' : '→'}
            </div>
          )}
          <GridTable table={panel} />
        </div>
      ))}
    </div>
  )
}
