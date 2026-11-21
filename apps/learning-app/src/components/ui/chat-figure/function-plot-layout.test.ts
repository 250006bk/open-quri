import { describe, expect, it } from 'vitest'
import { compileExpression } from './expression'
import { expressionSegments, valueBounds } from './function-plot-layout'

const expressionLine = (expr: string, range: [number, number], logY = false) => ({
  segments: expressionSegments(expr, range, false, logY),
  valueAt: compileExpression(expr)!,
})

describe('valueBounds', () => {
  it('1/x と tan(x) は、発散する点の近くの大きな値を範囲に入れない', () => {
    const [low, high] = valueBounds([
      expressionLine('1/x', [-3.2, 3.2]),
      expressionLine('tan(x)', [-3.2, 3.2]),
    ])
    expect(low).toBeGreaterThanOrEqual(-20)
    expect(high).toBeLessThanOrEqual(20)
  })

  it('左右とも同じ向きに発散する 1/(x - 0.25)² は、上の大きな値だけを入れない', () => {
    const [low, high] = valueBounds([expressionLine('1/(x-0.25)**2', [-1, 1])])
    expect(low).toBeCloseTo(0.64)
    expect(high).toBeLessThanOrEqual(100)
  })

  it('発散しない exp(x) は、大きな値まで入れる', () => {
    expect(valueBounds([expressionLine('exp(x)', [0, 5])])[1]).toBeCloseTo(Math.exp(5))
  })

  it.each([
    ['山', 'exp(-40000*(x-0.0018)**2)', 1],
    ['谷', '-exp(-40000*(x-0.0018)**2)', 0],
  ] as const)('計算する点の間に頂上がある鋭い%sは、計算した点の頂上まで入れる', (_, expr, side) => {
    expect(Math.abs(valueBounds([expressionLine(expr, [-1, 1])])[side])).toBeGreaterThan(0.87)
  })

  it('途中の描けない区間で切れても、発散しない線は値をすべて入れる', () => {
    const [low, high] = valueBounds([expressionLine('sqrt(x**2 - 1)', [-3, 3])])
    expect(low).toBe(0)
    expect(high).toBeCloseTo(Math.sqrt(8))
  })

  it('発散するのと反対の側にある谷底は、削らずに入れる', () => {
    // x = 0 では上に発散し、x = 1 で 1e-8 の谷底になる
    expect(
      valueBounds([expressionLine('((x-1)**2+1e-8)/abs(x)', [-3, 3], true)])[0]
    ).toBeLessThanOrEqual(1e-8)
  })

  it('値が 0 になる谷底は、両隣の値が谷底の何倍でも削らずに入れる', () => {
    // 0 の何倍も 0 なので、大きさだけで比べると近くの値がすべて発散に見える
    expect(valueBounds([expressionLine('min(1, abs(10*x))', [-1, 1])])[0]).toBe(0)
  })

  it('データの線は、飛び抜けた値も削らずに入れる', () => {
    const points: [number, number][] = [
      [0, 1],
      [1, 1000],
      [2, 1],
    ]
    expect(valueBounds([{ segments: [points] }])).toEqual([1, 1000])
  })
})
