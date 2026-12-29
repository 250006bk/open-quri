import { useRef, useState } from 'react'
import { CircleAlert, Loader2, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useTranslation } from '@/i18n/messages'
import { cn } from '@/lib/utils'
import { useNoteBlur } from '../hooks/useNoteBlur'
import { sortNotes } from '../lib/noteOrder'
import { resolveNotePageChip } from '../lib/notePage'
import type { AnnotationViewer, NoteSortOrder, NoteView } from '../types'
import { NoteEditor } from './NoteEditor'
import { NotePageChip } from './NotePageChip'
import { NoteSortMenu } from './NoteSortMenu'

export type AnnotationsPanelProps = {
  /** 今ビューアに表示しているドキュメント */
  viewer: AnnotationViewer
  /** この教材の自分の付箋。並べ替えはパネルが行う */
  notes: NoteView[]
  /** Notebook では使わない（常に新着順） */
  sortOrder: NoteSortOrder
  onSortOrderChange: (order: NoteSortOrder) => void
  /** 空の付箋を一覧に追加し、その ID を返す。パネルはそのカードへフォーカスを移す */
  onCreateNote: () => string
  onNoteChange: (id: string, body: string) => void
  onNoteBlur: (id: string) => void
  /** 削除の確認で「削除」を選んだときだけ呼ぶ */
  onNoteDelete: (id: string) => void
  onPageJump: (pageNumber: number) => void
  /** 一覧の読み込み中。メモがないときの案内と区別して表示する */
  loading?: boolean
  /** 一覧を読み込めなかった */
  loadFailed?: boolean
}

/** サイドパネルの「メモ」タブ。教材ごとの自分の付箋を一覧で表示し、どの欄もクリックするとそのまま書ける（保存は呼び出し側が行う） */
export function AnnotationsPanel({
  viewer,
  notes,
  sortOrder,
  onSortOrderChange,
  onCreateNote,
  onNoteChange,
  onNoteBlur,
  onNoteDelete,
  onPageJump,
  loading = false,
  loadFailed = false,
}: Readonly<AnnotationsPanelProps>) {
  const t = useTranslation()
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null)
  const deleteTriggerRef = useRef<HTMLButtonElement | null>(null)
  const createButtonRef = useRef<HTMLButtonElement>(null)
  const focusOnMountIdRef = useRef<string | null>(null)
  const { handleBlur, isLeaving } = useNoteBlur(onNoteBlur)
  const sortedNotes = sortNotes(notes, sortOrder, viewer)

  return (
    <div data-slot="annotations-panel" className="flex h-full min-h-0 flex-col">
      {viewer.kind === 'pdf' && (
        <div className="flex items-center justify-end px-4 py-2.5">
          <NoteSortMenu value={sortOrder} onChange={onSortOrderChange} />
        </div>
      )}
      <div
        className={cn(
          'min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-4',
          viewer.kind !== 'pdf' && 'pt-3'
        )}
      >
        <button
          ref={createButtonRef}
          type="button"
          onClick={() => {
            focusOnMountIdRef.current = onCreateNote()
          }}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-border py-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <Plus aria-hidden className="size-4" />
          {t('material_note_create')}
        </button>

        {loading && (
          <p className="flex items-center justify-center gap-1.5 py-12 text-sm text-muted-foreground">
            <Loader2 aria-hidden className="size-4 animate-spin" />
            {t('common_loading')}
          </p>
        )}
        {!loading && loadFailed && (
          <p
            className={cn(
              'flex items-start gap-1.5 text-sm text-destructive',
              sortedNotes.length === 0 && 'justify-center py-12 text-center'
            )}
          >
            <CircleAlert aria-hidden className="size-4 shrink-0 translate-y-0.5" />
            {t('material_annotations_load_failed')}
          </p>
        )}
        {!loading && !loadFailed && sortedNotes.length === 0 && (
          <div className="py-12 text-center">
            <p className="text-sm text-muted-foreground">{t('material_annotations_empty')}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t('material_annotations_empty_hint')}
            </p>
          </div>
        )}
        {/* 一覧を読み込めなくても、この画面で書いた付箋は notes に入っているので表示する */}
        {sortedNotes.length > 0 && (
          <ul className="space-y-3">
            {sortedNotes.map((note) => {
              const chip = resolveNotePageChip(note.page, viewer)
              return (
                <li key={note.id}>
                  <NoteEditor
                    label={t('material_note_body_aria')}
                    placeholder={t('material_note_new_placeholder')}
                    value={note.body}
                    saveStatus={note.saveStatus}
                    readOnly={note.isDeleting}
                    textareaRef={(el) => {
                      if (el && focusOnMountIdRef.current === note.id) {
                        focusOnMountIdRef.current = null
                        el.focus()
                      }
                    }}
                    onChange={(body) => onNoteChange(note.id, body)}
                    onBlur={(e) => handleBlur(note.id, e)}
                    pageChip={
                      chip.kind !== 'none' && <NotePageChip chip={chip} onJump={onPageJump} />
                    }
                    deleteAction={
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t('material_note_delete_aria')}
                        onClick={(e) => {
                          if (isLeaving(note.id)) return
                          deleteTriggerRef.current = e.currentTarget
                          setDeleteTargetId(note.id)
                        }}
                        className="ms-auto text-secondary-foreground"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    }
                  />
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <Dialog
        open={deleteTargetId != null}
        onOpenChange={(open) => !open && setDeleteTargetId(null)}
      >
        <DialogContent
          showCloseButton={false}
          onCloseAutoFocus={(e) => {
            // 「キャンセル」や Esc で閉じたら、押した削除ボタンへフォーカスを戻す。削除したときはカードが消えるため、作成ボタンへ移す
            e.preventDefault()
            const trigger = deleteTriggerRef.current
            const target = trigger?.isConnected ? trigger : createButtonRef.current
            target?.focus()
          }}
        >
          <DialogHeader>
            <DialogTitle>{t('material_note_delete_title')}</DialogTitle>
            <DialogDescription>{t('material_note_delete_description')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTargetId(null)}>
              {t('material_note_delete_cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (deleteTargetId != null) onNoteDelete(deleteTargetId)
                deleteTriggerRef.current = null
                setDeleteTargetId(null)
              }}
            >
              {t('material_note_delete_confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
