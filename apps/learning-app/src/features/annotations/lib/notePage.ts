import type { AnnotationViewer, NotePageRef } from '../types'

export type NotePageChip =
  | { kind: 'none' }
  | { kind: 'pending'; pageNumber: number }
  | { kind: 'jumpable'; pageNumber: number }
  | { kind: 'unavailable'; pageNumber: number }

/** どのドキュメントで書いた付箋でも、今のドキュメントで同じ番号のページへ移動できるかどうかで決める（範囲外の番号を最終ページに置き換えない） */
export function resolveNotePageChip(
  page: NotePageRef | null,
  viewer: AnnotationViewer
): NotePageChip {
  if (page == null) return { kind: 'none' }
  const { pageNumber } = page
  if (viewer.kind !== 'pdf') return { kind: 'unavailable', pageNumber }
  if (viewer.pageCount == null) return { kind: 'pending', pageNumber }
  return pageNumber <= viewer.pageCount
    ? { kind: 'jumpable', pageNumber }
    : { kind: 'unavailable', pageNumber }
}
