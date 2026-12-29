import { describe, expect, it } from 'vitest'
import { resolveNotePageChip } from './notePage'
import type { AnnotationViewer } from '../types'

const pdf = (pageCount: number | null): AnnotationViewer => ({
  kind: 'pdf',
  documentId: 'doc-ja',
  pageCount,
})

describe('resolveNotePageChip', () => {
  it('ページ参照のない付箋ではページ表示を出さない', () => {
    expect(resolveNotePageChip(null, pdf(12))).toEqual({ kind: 'none' })
  })

  it('今の PDF の範囲内なら押せる', () => {
    expect(resolveNotePageChip({ documentId: 'doc-ja', pageNumber: 12 }, pdf(12))).toEqual({
      kind: 'jumpable',
      pageNumber: 12,
    })
  })

  it('範囲外のページは、最終ページの番号に置き換えず、押せない表示にする', () => {
    expect(resolveNotePageChip({ documentId: 'doc-ja', pageNumber: 30 }, pdf(12))).toEqual({
      kind: 'unavailable',
      pageNumber: 30,
    })
  })

  it('別のドキュメントで書いた付箋も、今のドキュメントの同じ番号のページへ移動できる', () => {
    expect(resolveNotePageChip({ documentId: 'doc-en', pageNumber: 5 }, pdf(12))).toEqual({
      kind: 'jumpable',
      pageNumber: 5,
    })
  })

  it('PDF の総ページ数を読み込んでいる間は、範囲外とは判定せず、押せない表示にする', () => {
    expect(resolveNotePageChip({ documentId: 'doc-ja', pageNumber: 3 }, pdf(null))).toEqual({
      kind: 'pending',
      pageNumber: 3,
    })
  })

  it('今のドキュメントが PDF でないときは、範囲外と同じく押せない表示にする', () => {
    expect(
      resolveNotePageChip({ documentId: 'doc-ja', pageNumber: 3 }, { kind: 'notebook' })
    ).toEqual({ kind: 'unavailable', pageNumber: 3 })
  })
})
