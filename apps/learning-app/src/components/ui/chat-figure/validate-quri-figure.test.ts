import { describe, expect, it } from 'vitest'
import { quriFigureExamples } from './chat-figure.fixtures'
import { validateQuriFigure } from './validate-quri-figure'

describe('validateQuriFigure', () => {
  describe('関数のグラフ', () => {
    const { series, data, ...withoutLines } = quriFigureExamples.function_plot
    const line = { label: '線', points: [[1, 1] as [number, number], [2, 2] as [number, number]] }

    it('式の線もデータの線もないものは、形式に合わない', () => {
      expect(validateQuriFigure(withoutLines)).toBe(false)
    })

    it('式の線だけ、データの線だけ、両方のどれも形式に合う', () => {
      expect(validateQuriFigure({ ...withoutLines, series })).toBe(true)
      expect(validateQuriFigure({ ...withoutLines, data: data ?? [line] })).toBe(true)
      expect(validateQuriFigure({ ...withoutLines, series, data: data ?? [line] })).toBe(true)
    })
  })
})
