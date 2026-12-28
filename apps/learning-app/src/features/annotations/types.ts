/** メモ（annotations）のうち、付箋（note）を表示するための型。UI では一覧とタブを「メモ」、1 件ずつの書き込みを「付箋」と呼ぶ */

/** 付箋の保存の状態。自動で送り直すのは unreachable（通信エラー・サーバー障害・401）だけ。cannot_create は作成の 403・404、forbidden は更新と削除の 403 */
export type NoteSaveStatus =
  | 'idle'
  | 'unreachable'
  | 'deleted'
  | 'cannot_create'
  | 'forbidden'
  | 'invalid'
  | 'limit_reached'

/** 記入時のページ参照。`documentId` はドキュメントが削除されると null になる */
export type NotePageRef = {
  documentId: string | null
  pageNumber: number
}

/** 作成時は、記入元のドキュメントを指定する */
export type NewNotePageRef = NotePageRef & { documentId: string }

export type NoteView = {
  id: string
  /** 入力中の本文（保存済みとは限らない） */
  body: string
  page: NotePageRef | null
  /** 作成日時（ISO 8601）。並び順の基準で、編集では変わらない */
  createdAt: string
  saveStatus: NoteSaveStatus
  isDeleting?: boolean
}

/** 今ビューアに表示しているドキュメント。ページ表示の判定と並び順の切り替えに使う */
export type AnnotationViewer =
  | {
      kind: 'pdf'
      documentId: string
      /** 総ページ数。読み込み中は null */
      pageCount: number | null
    }
  | { kind: 'notebook' }

export type NoteSortOrder = 'newest' | 'page'
