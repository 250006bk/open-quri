import { describe, it, expect } from 'vitest'
import { toContextItem } from './types'
import type { ContextReference } from './types'

describe('toContextItem', () => {
  it('material 参照を PromptInputContextItem に変換する', () => {
    const ref: ContextReference = {
      type: 'material',
      materialId: 'mat-123',
      label: '講義2: 最適化',
    }

    const item = toContextItem(ref)

    expect(item).toEqual({ id: 'mat-123', title: '講義2: 最適化' })
  })

  it('probing_result 参照を PromptInputContextItem に変換する', () => {
    const ref: ContextReference = {
      type: 'probing_result',
      probingResultId: 'pr-456',
      label: '理解度チェック #3',
    }

    const item = toContextItem(ref)

    expect(item).toEqual({ id: 'pr-456', title: '理解度チェック #3' })
  })
})
