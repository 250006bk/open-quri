import { describe, it, expect } from 'vitest'
import type { components } from '@quri/contracts/types'
import {
  collectKnownReferenceLabels,
  serverMessageToStore,
  restoreReferenceLabels,
} from './server-mappers'
import type { ChatMessage } from '../stores/chatStore'

type ServerChatMessage = components['schemas']['ChatMessage']

function serverMessage(overrides: Partial<ServerChatMessage> = {}): ServerChatMessage {
  return {
    id: 'm-1',
    role: 'user',
    content: 'question',
    sent_at: '2026-01-01T00:00:00Z',
    feedback: null,
    citations: [],
    references: [],
    trace_steps: [],
    sequence_id: 'seq-1',
    parent_sequence_id: null,
    sibling_index: 0,
    sibling_count: 1,
    sibling_ids: ['seq-1'],
    ...overrides,
  } as ServerChatMessage
}

describe('serverMessageToStore', () => {
  it('sequence/sibling メタデータと timestamp を camelCase へ変換する', () => {
    const result = serverMessageToStore(
      serverMessage({
        sequence_id: 'seq-2',
        parent_sequence_id: 'seq-1',
        sibling_index: 1,
        sibling_count: 2,
        sibling_ids: ['seq-1', 'seq-2'],
      })
    )

    expect(result).toMatchObject({
      id: 'm-1',
      role: 'user',
      content: 'question',
      timestamp: new Date('2026-01-01T00:00:00Z').getTime(),
      sequenceId: 'seq-2',
      parentSequenceId: 'seq-1',
      siblingIndex: 1,
      siblingCount: 2,
      siblingSequenceIds: ['seq-1', 'seq-2'],
    })
  })

  it('契約に label が無いため、references の label は識別子を仮置きする', () => {
    const result = serverMessageToStore(
      serverMessage({ references: [{ type: 'material', material_id: 'mat-1' }] })
    )

    expect(result.references).toEqual([{ type: 'material', materialId: 'mat-1', label: 'mat-1' }])
  })

  it('教材添付参照の言語版 ID を引き継ぐ（特定できなかった参照は null のまま）', () => {
    const result = serverMessageToStore(
      serverMessage({
        references: [
          { type: 'material', material_id: 'mat-1', document_id: 'doc-en' },
          { type: 'material', material_id: 'mat-2', document_id: null },
        ],
      })
    )

    expect(result.references).toEqual([
      { type: 'material', materialId: 'mat-1', documentId: 'doc-en', label: 'mat-1' },
      { type: 'material', materialId: 'mat-2', documentId: null, label: 'mat-2' },
    ])
  })

  it('引用の言語版・revision を camelCase へ変換する', () => {
    const result = serverMessageToStore(
      serverMessage({
        role: 'assistant',
        citations: [
          {
            source_type: 'material',
            media_type: 'application/pdf',
            title: 'Slides',
            excerpt: '抜粋',
            material_id: 'mat-1',
            document_type: 'file',
            document_id: 'doc-en',
            document_locale: 'en',
            revision_id: null,
            page_number: 3,
          },
        ],
      })
    )

    expect(result.citations?.[0]).toMatchObject({
      documentId: 'doc-en',
      documentLocale: 'en',
      revisionId: null,
      pageNumber: 3,
    })
  })
})

describe('restoreReferenceLabels', () => {
  const previous: ChatMessage[] = [
    {
      id: 'u-old',
      role: 'user',
      content: 'old',
      timestamp: 1000,
      references: [{ type: 'material', materialId: 'mat-1', label: 'スライド資料' }],
    },
  ]

  it('同じ materialId の既知 label をサーバー再取得後のメッセージへ復元する', () => {
    const reloaded: ChatMessage[] = [
      {
        id: 'u-new',
        role: 'user',
        content: 'new',
        timestamp: 2000,
        references: [{ type: 'material', materialId: 'mat-1', label: 'mat-1' }],
      },
    ]

    const result = restoreReferenceLabels(reloaded, collectKnownReferenceLabels(previous))

    expect(result[0].references).toEqual([
      { type: 'material', materialId: 'mat-1', label: 'スライド資料' },
    ])
  })

  it('既知 label が無い参照はそのまま返す', () => {
    const reloaded: ChatMessage[] = [
      {
        id: 'u-new',
        role: 'user',
        content: 'new',
        timestamp: 2000,
        references: [{ type: 'material', materialId: 'mat-unknown', label: 'mat-unknown' }],
      },
    ]

    const result = restoreReferenceLabels(reloaded, collectKnownReferenceLabels(previous))

    expect(result[0].references).toEqual([
      { type: 'material', materialId: 'mat-unknown', label: 'mat-unknown' },
    ])
  })

  it('復元対象が無ければ入力配列をそのまま返す', () => {
    const reloaded: ChatMessage[] = [
      { id: 'a-new', role: 'assistant', content: 'answer', timestamp: 2000 },
    ]

    expect(restoreReferenceLabels(reloaded, new Map())).toBe(reloaded)
  })

  it('参照のない枝を経由して元の枝へ戻っても既知 label を復元する', () => {
    const branchWithoutReference: ChatMessage[] = [
      { id: 'u-a', role: 'user', content: 'branch A', timestamp: 1000 },
    ]
    const reloadedBranchWithReference: ChatMessage[] = [
      {
        id: 'u-b',
        role: 'user',
        content: 'branch B',
        timestamp: 2000,
        references: [{ type: 'material', materialId: 'mat-1', label: 'mat-1' }],
      },
    ]

    const labelsFromBranchB = collectKnownReferenceLabels(previous)
    const labelsAfterBranchA = collectKnownReferenceLabels(
      branchWithoutReference,
      labelsFromBranchB
    )

    expect(
      restoreReferenceLabels(reloadedBranchWithReference, labelsAfterBranchA)[0].references
    ).toEqual([{ type: 'material', materialId: 'mat-1', label: 'スライド資料' }])
  })
})
