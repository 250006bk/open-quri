import type { ReactNode } from 'react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export type ContentPreviewDialogProps = {
  /** ダイアログの開閉状態 */
  open: boolean
  /** 開閉状態の変更コールバック */
  onOpenChange: (open: boolean) => void
  /** 引用元教材のタイトル */
  title: ReactNode
  /** 引用元教材のプレビュー */
  preview: ReactNode
  /** 引用箇所など、プレビュー下部に表示する補足 */
  actions?: ReactNode
}

/** チャットの引用元教材を確認するためのプレビューダイアログ。 */
export function ContentPreviewDialog({
  open,
  onOpenChange,
  title,
  preview,
  actions,
}: ContentPreviewDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        <div className="overflow-hidden rounded-lg border border-border bg-muted/30">{preview}</div>

        {actions && <DialogFooter>{actions}</DialogFooter>}
      </DialogContent>
    </Dialog>
  )
}
