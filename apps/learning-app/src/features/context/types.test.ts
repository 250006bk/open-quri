import { describe, it, expect } from 'vitest'
import { toContextItem, toMaterialReference } from './types'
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

describe('toMaterialReference', () => {
  it('添付時に表示していた言語版を教材添付参照に固定する', () => {
    expect(
      toMaterialReference({ id: 'mat-123', title: 'Lecture slides', documentId: 'doc-en' })
    ).toEqual({
      type: 'material',
      materialId: 'mat-123',
      documentId: 'doc-en',
      label: 'Lecture slides',
    })
  })

  it('言語版が分からない（旧サーバーの一覧から選んだ）添付は documentId を持たない', () => {
    expect(toMaterialReference({ id: 'mat-123', title: '講義' })).toEqual({
      type: 'material',
      materialId: 'mat-123',
      label: '講義',
    })
  })
})
