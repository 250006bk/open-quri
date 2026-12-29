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

type LeaveNotesDialogProps = {
  open: boolean
  onStay: () => void
  onLeave: () => void
}

/** 保存できていない付箋を残したまま、アプリ内で別の画面へ移ろうとしたときの確認 */
export function LeaveNotesDialog({ open, onStay, onLeave }: Readonly<LeaveNotesDialogProps>) {
  const t = useTranslation()
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onStay()}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{t('material_note_leave_title')}</DialogTitle>
          <DialogDescription>{t('material_note_leave_description')}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onStay}>
            {t('material_note_leave_stay')}
          </Button>
          <Button variant="destructive" onClick={onLeave}>
            {t('material_note_leave_confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
