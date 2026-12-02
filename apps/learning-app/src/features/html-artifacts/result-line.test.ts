import { describe, expect, it } from 'vitest'
import { resultLine } from './result-line'

const t = (key: string) => (key === 'html_artifacts_result_completed' ? '結果: 完了' : '結果: 途中')

describe('resultLine', () => {
  it('detail の改行を空白にし、前後の空白を除いて 1 行にする', () => {
    expect(
      resultLine({ completed: true, score: 4, maxScore: 5, detail: '\n 1 問\nまちがえた \n' }, t)
    ).toBe('結果: 完了 · 4 / 5 · 1 問 まちがえた')
  })

  it('detail が改行や空白だけなら、区切りを付けない', () => {
    expect(resultLine({ completed: true, detail: ' \r\n ' }, t)).toBe('結果: 完了')
  })
})
