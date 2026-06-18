import type { ReactNode } from 'react'
import { Expand, MessageCirclePlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { t } from '@/i18n/messages'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'

export type ContentPreviewDialogProps = {
  /** ダイアログの開閉状態 */
  open: boolean
  /** 開閉状態の変更コールバック */
  onOpenChange: (open: boolean) => void
  /** コンテンツタイトル */
  title: string
  /** コンテンツの説明 */
  description?: string
  /** プレビュー領域（container が PDF サムネイルなどを注入） */
  preview?: ReactNode
  /**
   * コンテンツの種類による開くボタンの挙動。
   * - 'fullscreen': `onOpen` コールバックで全画面表示へ遷移
   */
  openAction?: 'fullscreen'
  /** フッターを完全にカスタムする場合（設定時はデフォルトボタンを非表示） */
  actions?: ReactNode
  /** デフォルトフッターを保ったまま「全画面で見る」の左に足す副アクション（例: Colab 導線） */
  secondaryAction?: ReactNode
  /** チャットに追加 */
  onAddToContext?: () => void
  /** 全画面で開く（`openAction='fullscreen'` 時のクリックコールバック） */
  onOpen?: () => void
}

/**
 * コンテンツプレビューダイアログ — 教材・資料・理解度チェックをプレビューし、
 * アクションを選択できる。LinkDocument は学習者画面で anchor または disabled カードとして
 * 直接描画されるため、このダイアログには到達しない。
 */
export function ContentPreviewDialog({
  open,
  onOpenChange,
  title,
  description,
  preview,
  openAction = 'fullscreen',
  actions,
  secondaryAction,
  onAddToContext,
  onOpen,
}: ContentPreviewDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>

        {/* プレビュー領域 */}
        {preview ? (
          <div className="overflow-hidden rounded-lg border border-border bg-muted/30">
            {preview}
          </div>
        ) : (
          <div className="flex h-40 items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
            {t('material_preview_empty')}
          </div>
        )}

        <DialogFooter className="sm:justify-between">
          {actions ?? (
            <>
              {onAddToContext && (
                <Button variant="outline" onClick={onAddToContext}>
                  <MessageCirclePlus className="size-4" />
                  {t('material_preview_add_to_chat')}
                </Button>
              )}
              {/* secondaryAction（Colab 導線等）は主アクションを置き換えず、その左に並べる */}
              <div className="flex items-center gap-2">
                {secondaryAction}
                {openAction === 'fullscreen' && onOpen && (
                  <Button onClick={onOpen}>
                    <Expand className="size-4" />
                    {t('material_preview_open_fullscreen')}
                  </Button>
                )}
              </div>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
