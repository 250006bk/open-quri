import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { OpenapiQueryClient } from 'openapi-react-query'
import type { components, paths } from '@quri/contracts/types'
import { useApi, useClient } from '@/lib/api-context'
import type { AnnotationsPanelProps } from '../components/AnnotationsPanel'
import { createNoteAutosave, type SavedNote } from '../lib/noteAutosave'
import { generateNoteId } from '../lib/noteId'
import { createNoteSender } from '../lib/noteSender'
import { useNoteSortOrderStore } from '../stores/noteSortOrderStore'
import type { AnnotationViewer, NewNotePageRef, NoteView } from '../types'

type Annotation = components['schemas']['Annotation']

const AUTOSAVE_TIMING = { idleMs: 1000, intervalMs: 3000 }
/** 離れる前に、送信が終わるのを待つ時間の上限。超えたら未保存とみなして確認を表示する */
const LEAVE_SETTLE_TIMEOUT_MS = 3000

type UseMaterialNotesOptions = {
  materialId: string
  viewer: AnnotationViewer | null
  /** 付箋を作成したときに記録するページ（PDF のときだけ） */
  getCurrentPage: () => NewNotePageRef | null
  onNoteCreated?: (note: SavedNote) => void
  /** 既定は 1 秒・3 秒。結合テストを実時間で実行するため、短い値を渡せるようにしている */
  timing?: { idleMs: number; intervalMs: number }
}

export type MaterialNotes = {
  panel: Omit<AnnotationsPanelProps, 'onPageJump'> | null
  /** パネルを閉じるときに呼ぶ。すべての欄を離れたときと同じく、空の付箋は削除し、未送信の変更はすぐに送る */
  leaveAll: () => void
  /** 画面を離れる前に呼ぶ。送信が終わるのを待ち、保存できていない変更がなければ true を返す */
  prepareToLeave: () => Promise<boolean>
  /** アプリ内の確認で「移動する」を選んだときに呼ぶ。外部から開いたページで戻るとき、ブラウザの確認を重ねて表示しない */
  allowLeave: () => void
}

const listOptionsOf = ($api: OpenapiQueryClient<paths>, materialId: string) =>
  $api.queryOptions('get', '/v1/materials/{material_id}/annotations', {
    params: { path: { material_id: materialId } },
  })

const toSavedNote = (annotation: Annotation): SavedNote => ({
  id: annotation.id,
  body: annotation.body,
  page: annotation.page && {
    documentId: annotation.page.document_id,
    pageNumber: annotation.page.page_number,
  },
  createdAt: annotation.created_at,
})

const toAnnotation = (note: SavedNote): Annotation => ({
  id: note.id,
  kind: 'note',
  body: note.body,
  page: note.page && { document_id: note.page.documentId, page_number: note.page.pageNumber },
  created_at: note.createdAt,
})

/** 教材ごとのメモの一覧と自動保存。サーバーから取得した一覧に、書いている途中の付箋の本文と保存の状態を反映して返す */
export function useMaterialNotes({
  materialId,
  viewer,
  getCurrentPage,
  onNoteCreated,
  timing: { idleMs, intervalMs } = AUTOSAVE_TIMING,
}: UseMaterialNotesOptions): MaterialNotes {
  const $api = useApi()
  const client = useClient()
  const queryClient = useQueryClient()
  const listQuery = useQuery({ ...listOptionsOf($api, materialId), enabled: viewer !== null })

  const { autosave, updateList, savedNoteOf } = useMemo(() => {
    const { queryKey } = listOptionsOf($api, materialId)
    const filter = { queryKey, exact: true }
    const updateList = (update: (list: Annotation[]) => Annotation[]) => {
      // 書き込みの前に始めた GET をキャンセルしてから、書き込みの結果を反映する。キャンセルによるキャッシュの復元は同期的に行われる
      void queryClient.cancelQueries(filter)
      const state = queryClient.getQueryState(queryKey)
      const needsRefetch = state?.data === undefined || state.isInvalidated
      queryClient.setQueryData<Annotation[]>(queryKey, (list = []) => update(list))
      if (needsRefetch) void queryClient.invalidateQueries(filter)
    }
    const savedNoteOf = (id: string) => {
      const annotation = queryClient
        .getQueryData<Annotation[]>(queryKey)
        ?.find((note) => note.kind === 'note' && note.id === id)
      return annotation && toSavedNote(annotation)
    }
    const autosave = createNoteAutosave({
      sender: createNoteSender(client, materialId),
      idleMs,
      intervalMs,
      onUpdated: (id, body) =>
        updateList((list) => list.map((a) => (a.id === id ? { ...a, body } : a))),
      onDeleted: (id) => updateList((list) => list.filter((a) => a.id !== id)),
    })
    return { autosave, updateList, savedNoteOf }
  }, [$api, client, queryClient, materialId, idleMs, intervalMs])
  useEffect(() => {
    autosave.start()
    return () => {
      // ブラウザの「戻る」など、確認を表示できない離れ方でも、未送信の変更はここで送る
      autosave.leaveAll()
      autosave.stop()
    }
  }, [autosave])
  const entries = useSyncExternalStore(autosave.subscribe, autosave.getSnapshot)
  const sortOrder = useNoteSortOrderStore((state) => state.sortOrder)
  const setSortOrder = useNoteSortOrderStore((state) => state.setSortOrder)

  const serverNotes = useMemo(
    () => (listQuery.data ?? []).filter((annotation) => annotation.kind === 'note'),
    [listQuery.data]
  )
  const notes = useMemo(() => {
    const serverIds = new Set(serverNotes.map((note) => note.id))
    const views = serverNotes.map(
      (annotation): NoteView =>
        entries.get(annotation.id) ?? { ...toSavedNote(annotation), saveStatus: 'idle' }
    )
    // 新しい付箋や、一覧から消えた付箋の未保存の本文も表示する
    entries.forEach((entry) => {
      if (!serverIds.has(entry.id)) views.push(entry)
    })
    return views
  }, [serverNotes, entries])

  const leaveAll = useCallback(() => autosave.leaveAll(), [autosave])

  const prepareToLeave = useCallback(async () => {
    leaveAll()
    await Promise.race([
      autosave.whenSettled(),
      new Promise((resolve) => setTimeout(resolve, LEAVE_SETTLE_TIMEOUT_MS)),
    ])
    return !autosave.hasUnsaved()
  }, [autosave, leaveAll])

  const leaveAllowedRef = useRef(false)
  const allowLeave = useCallback(() => {
    leaveAllowedRef.current = true
  }, [])

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (leaveAllowedRef.current || !autosave.hasUnsaved()) return
      autosave.flushAll()
      event.preventDefault()
      // 古いブラウザは returnValue を設定しないと確認を表示しない
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [autosave])

  return {
    panel: viewer && {
      viewer,
      notes,
      sortOrder,
      onSortOrderChange: setSortOrder,
      onCreateNote: () => {
        const id = generateNoteId()
        autosave.startNew(id, getCurrentPage(), new Date().toISOString(), (note) => {
          updateList((list) => [toAnnotation(note), ...list.filter((a) => a.id !== note.id)])
          onNoteCreated?.(note)
        })
        return id
      },
      onNoteChange: (id, body) => autosave.edit(id, body, savedNoteOf(id)),
      onNoteBlur: (id) => autosave.blur(id),
      onNoteDelete: (id) => autosave.requestDelete(id, savedNoteOf(id)),
      loading: listQuery.isPending,
      loadFailed: listQuery.isError,
    },
    leaveAll,
    prepareToLeave,
    allowLeave,
  }
}
