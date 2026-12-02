import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { readFrameMessage } from './frame-message'

// frame-message.ts が約束する、検査の結果の配列と文字列の上限
const MAX_ITEMS = 10
const MAX_TEXT = 300

// postMessage は構造化複製で運ぶので、JSON にない値（Map・Date・BigInt・null prototype など）も届く
const anyValue = fc.oneof(
  fc.constant(null),
  fc.anything({
    withBigInt: true,
    withBoxedValues: true,
    withDate: true,
    withMap: true,
    withNullPrototype: true,
    withSet: true,
    withSparseArray: true,
    withTypedArray: true,
  })
)

const fromFrame = (type: unknown, payload: unknown) => ({
  source: 'quri-artifact',
  type,
  report: payload,
  result: payload,
})

// 上限の 1 つ違いを見つけるため、上限ちょうどと、それを超える長さを出す
const longText = fc.string({ unit: 'binary', minLength: MAX_TEXT, maxLength: MAX_TEXT * 3 })
const longList = fc.array(fc.oneof(longText, fc.string(), anyValue), {
  minLength: MAX_ITEMS,
  maxLength: MAX_ITEMS * 3,
})
const anyNumber = fc.oneof(
  fc.double(),
  fc.constantFrom(Number.NaN, Infinity, -Infinity, -1, 0.5, 120.7, -0, 1e300)
)

// 欄ごとに、上限を超える値と、型の違う値（boxed の値や Map など）を混ぜる
const orAny = (value: fc.Arbitrary<unknown>) => fc.oneof({ arbitrary: value, weight: 3 }, anyValue)

/** 教材のコードが、枠の口になりすまして送る、大きな知らせや型の違う知らせ */
const forged = fc.oneof(
  fc
    .record({
      errors: orAny(longList),
      blocked: orAny(longList),
      textLength: orAny(anyNumber),
      overflowsWidth: orAny(fc.boolean()),
      interactive: orAny(anyNumber),
    })
    .map((report) => fromFrame('check', report)),
  fc
    .record({
      completed: orAny(fc.boolean()),
      score: orAny(anyNumber),
      maxScore: orAny(anyNumber),
      detail: orAny(longText),
    })
    .map((result) => fromFrame('report', result))
)

const isCount = (value: unknown) => Number.isInteger(value) && (value as number) >= 0
const isText = (value: unknown) => typeof value === 'string' && value.length <= MAX_TEXT
const isTexts = (value: unknown[]) => value.length <= MAX_ITEMS && value.every(isText)
const isAbsentOr = (value: unknown, valid: (value: unknown) => boolean) =>
  value === undefined || valid(value)

describe('readFrameMessage の性質', () => {
  it('教材のコードが何を送っても、例外を投げず、無視するか、AI と欄に渡す値を型どおりで上限に収まったものにする', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          anyValue,
          fc.tuple(fc.constantFrom('check', 'report'), anyValue).map((args) => fromFrame(...args)),
          { arbitrary: forged, weight: 3 }
        ),
        (data) => {
          const message = readFrameMessage(data)
          if (message === null) return

          if (message.type === 'check') {
            const { errors, blocked, textLength, overflowsWidth, interactive } = message.report
            expect([isTexts(errors), isTexts(blocked)]).toStrictEqual([true, true])
            expect([isCount(textLength), isCount(interactive)]).toStrictEqual([true, true])
            expect(typeof overflowsWidth).toBe('boolean')
          } else {
            const { completed, score, maxScore, detail } = message.result
            expect(typeof completed).toBe('boolean')
            expect([score, maxScore].every((n) => isAbsentOr(n, Number.isFinite))).toBe(true)
            expect(isAbsentOr(detail, isText)).toBe(true)
          }
        }
      ),
      // 型の違う値が 1 つの欄にだけ入る組は稀なので、毎回見つけられる回数にする
      { numRuns: 1000 }
    )
  })
})
