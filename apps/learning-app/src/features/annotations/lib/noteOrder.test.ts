import { describe, expect, it } from 'vitest'
import { sortNotes } from './noteOrder'
import type { AnnotationViewer, NoteView } from '../types'

const viewer: AnnotationViewer = { kind: 'pdf', documentId: 'doc-ja', pageCount: 12 }

function note(id: string, createdAt: string, page: NoteView['page']): NoteView {
  return { id, body: id, page, createdAt, saveStatus: 'idle' }
}

const ids = (notes: NoteView[]) => notes.map((n) => n.id)

describe('sortNotes', () => {
  const p5old = note('p5-old', '2026-11-01T00:00:00Z', { documentId: 'doc-ja', pageNumber: 5 })
  const p5new = note('p5-new', '2026-11-03T00:00:00Z', { documentId: 'doc-ja', pageNumber: 5 })
  const p2 = note('p2', '2026-11-02T00:00:00Z', { documentId: 'doc-ja', pageNumber: 2 })
  const p30 = note('p30', '2026-11-04T00:00:00Z', { documentId: 'doc-ja', pageNumber: 30 })
  const p12 = note('p12', '2026-11-06T00:00:00Z', { documentId: 'doc-ja', pageNumber: 12 })
  const noPage = note('no-page', '2026-11-05T00:00:00Z', null)
  const otherDoc = note('other-doc', '2026-10-01T00:00:00Z', {
    documentId: 'doc-en',
    pageNumber: 1,
  })
  const deletedDoc = note('deleted-doc', '2026-10-02T00:00:00Z', {
    documentId: null,
    pageNumber: 1,
  })

  it('新着順は作成日時の新しい順', () => {
    expect(ids(sortNotes([p5old, p2, p5new], 'newest', viewer))).toEqual(['p5-new', 'p2', 'p5-old'])
  })

  it('ページ順はページ番号の順で、同じページの中は作成日時の順', () => {
    expect(ids(sortNotes([p5new, p2, p5old], 'page', viewer))).toEqual(['p2', 'p5-old', 'p5-new'])
  })

  it('ページ順で、範囲外のページの付箋は、記録したページ番号の位置に並べる', () => {
    // 末尾に送ったり、最終ページの番号に置き換えたりすると、p12 と p30 の並びや other-doc の位置が変わる
    expect(ids(sortNotes([otherDoc, p30, p12, p2], 'page', viewer))).toEqual([
      'p2',
      'p12',
      'p30',
      'other-doc',
    ])
  })

  it('ページ順で、ページ参照のない付箋・別ドキュメント・削除されたドキュメントの付箋は末尾に作成日時の順で並べる', () => {
    expect(ids(sortNotes([noPage, otherDoc, p2, deletedDoc], 'page', viewer))).toEqual([
      'p2',
      'other-doc',
      'deleted-doc',
      'no-page',
    ])
  })

  it('Notebook ではページ順を選んでいても新着順で並べる', () => {
    expect(ids(sortNotes([p5old, p2, p5new], 'page', { kind: 'notebook' }))).toEqual([
      'p5-new',
      'p2',
      'p5-old',
    ])
  })

  it('作成日時は文字列ではなく時刻として比べる（時差の表記が混ざっても正しく並ぶ）', () => {
    // 文字列として比べると、時差の表記のせいで逆の順になる組み合わせ
    const later = note('later', '2026-11-01T00:00:00.500Z', null)
    const earlier = note('earlier', '2026-11-01T08:00:00+09:00', null)
    expect(ids(sortNotes([earlier, later], 'newest', viewer))).toEqual(['later', 'earlier'])
  })

  it.each([
    { label: '新着順', order: 'newest', page: null },
    { label: 'ページ順の同じページ', order: 'page', page: { documentId: 'doc-ja', pageNumber: 5 } },
    { label: 'ページ順の末尾', order: 'page', page: null },
  ] as const)('$label で作成日時が同じなら、入力順によらず ID の昇順', ({ order, page }) => {
    const a = note('a', '2026-11-01T00:00:00Z', page)
    const b = note('b', '2026-11-01T09:00:00+09:00', page)

    expect(ids(sortNotes([a, b], order, viewer))).toEqual(['a', 'b'])
    expect(ids(sortNotes([b, a], order, viewer))).toEqual(['a', 'b'])
  })

  it('受け取った配列を書き換えない', () => {
    const input = [p5old, p5new]
    sortNotes(input, 'newest', viewer)
    expect(ids(input)).toEqual(['p5-old', 'p5-new'])
  })
})
