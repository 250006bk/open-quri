import { describe, it, expect } from 'vitest'
import { isAttachableReference, toContextItem, toMaterialReference } from './threadContext'
import type { ContextReference } from './threadContext'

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
  it('添付時に表示していたドキュメントを教材添付参照に固定する', () => {
    expect(
      toMaterialReference({ id: 'mat-123', title: 'Lecture slides', documentId: 'doc-en' })
    ).toEqual({
      type: 'material',
      materialId: 'mat-123',
      documentId: 'doc-en',
      label: 'Lecture slides',
    })
  })

  it('ドキュメントが分からない（旧サーバーの一覧から選んだ）添付は documentId を持たない', () => {
    expect(toMaterialReference({ id: 'mat-123', title: '講義' })).toEqual({
      type: 'material',
      materialId: 'mat-123',
      label: '講義',
    })
  })
})

describe('isAttachableReference', () => {
  it('ドキュメントを指定した教材・旧サーバーの教材（未指定）・理解度チェック結果は添付できる', () => {
    expect(
      isAttachableReference({ type: 'material', materialId: 'm', documentId: 'd', label: 'x' })
    ).toBe(true)
    expect(isAttachableReference({ type: 'material', materialId: 'm', label: 'x' })).toBe(true)
    expect(
      isAttachableReference({ type: 'probing_result', probingResultId: 'p', label: 'x' })
    ).toBe(true)
  })

  it('固定先を特定できない教材参照（documentId: null）は利用不可で、添付できない', () => {
    expect(
      isAttachableReference({ type: 'material', materialId: 'm', documentId: null, label: 'x' })
    ).toBe(false)
  })
})
