import { validateQuriFigure, type QuriFigure } from '@quri/contracts/figure'
import { compileExpression } from './expression'

const inRange = (index: number, length: number) => index < length

const cellInGrid = ([row, col]: number[], cells: unknown[][]) =>
  inRange(row, cells.length) && inRange(col, cells[row].length)

/**
 * JSON Schema では書けない、同じ図の中の番号の参照と、関数の式を確かめる。
 * 範囲外を指す図は、描くと要素が欠けたり別の要素を指したりするので描かない。
 */
function hasValidReferences(figure: QuriFigure): boolean {
  switch (figure.kind) {
    case 'function_plot':
      return figure.series.every(
        (series) => !('expr' in series) || compileExpression(series.expr) !== null
      )
    case 'steps':
      return (
        !figure.repeat ||
        (figure.repeat.from <= figure.repeat.to && inRange(figure.repeat.to, figure.items.length))
      )
    case 'layers':
      return (figure.skips ?? []).every(
        (skip) => inRange(skip.from, figure.blocks.length) && inRange(skip.to, figure.blocks.length)
      )
    case 'sequence':
      return figure.messages.every(
        (message) =>
          inRange(message.from, figure.actors.length) && inRange(message.to, figure.actors.length)
      )
    case 'grid': {
      const tables = 'panels' in figure ? figure.panels : [figure]
      return tables.every((table) =>
        (table.highlight ?? []).every((cell) => cellInGrid(cell, table.cells))
      )
    }
    case 'network':
      return figure.panels.every((panel) =>
        (panel.dropped ?? []).every(
          ([layer, neuron]) =>
            inRange(layer, panel.layers.length) && inRange(neuron, panel.layers[layer])
        )
      )
    default:
      return true
  }
}

/**
 * 回答の quri-figure コードブロックの中身を、図の形式として読み取る。
 * 読めない、形式に合わない、参照が範囲外のときは null を返し、呼び出し側は図を出さない。
 */
export function parseQuriFigure(code: string): QuriFigure | null {
  let data: unknown
  try {
    data = JSON.parse(code)
  } catch {
    return null
  }
  if (!validateQuriFigure(data)) return null
  return hasValidReferences(data) ? data : null
}
