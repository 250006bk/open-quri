import { describe, expect, it } from 'vitest'
import { compileExpression } from './expression'

describe('compileExpression', () => {
  it.each([
    ['x/2', 4, 2],
    ['2*sin(2*pi*x)', 0.25, 2],
    ['x**2 + 1', 3, 10],
    ['x^2', 3, 9],
    ['-x^2', 3, -9],
    ['exp(-x)', 0, 1],
    ['max(x, 1)', 0.5, 1],
    ['1.5e-1 * x', 2, 0.3],
    ['tanh(0)', 5, 0],
    ['e', 0, Math.E],
  ])('%s を x = %d で %d と計算する', (source, x, expected) => {
    expect(compileExpression(source)?.(x)).toBeCloseTo(expected)
  })

  it.each([
    ['alert(1)'],
    ['constructor'],
    ['x.constructor'],
    ['y + 1'],
    ['sin x'],
    ['(x + 1'],
    ['x + 1)'],
    ['x +'],
    [''],
    ['log(x, 10)'],
    ['sin(x, 1)'],
    ['max(x)'],
  ])('決めた記号と関数以外や、引数の数が合わない %s は null を返す', (source) => {
    expect(compileExpression(source)).toBeNull()
  })
})
