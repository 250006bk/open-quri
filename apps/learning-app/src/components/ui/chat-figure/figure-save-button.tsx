import { useState, type MouseEvent } from 'react'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useTranslation } from '@/i18n/messages'
import { archiveFileName } from '@/lib/material-document'
import { cn } from '@/lib/utils'

/** 題を、教材の保存と同じ決まりで PNG のファイル名にする。題が無いか点だけのときは figure にする。 */
function figureFileName(title: string | undefined) {
  let base = (title ?? '').trim().replace(/\.png$/i, '')
  // 点だけの題は名前が空になり、教材の既定の名前 material になってしまうので、先に除く。末尾の点と空白を正規表現で探すと、長い題で後戻りが増える
  while (base.endsWith('.') || base.endsWith(' ')) base = base.slice(0, -1)
  return archiveFileName(`${base || 'figure'}.png`)
}

/** 図を、題・凡例・説明を含めて PNG の画像で保存するボタン。画像はブラウザで、表示中の図から作る。 */
export function FigureSaveButton({
  getFigure,
  title,
}: Readonly<{
  /** 画像にする図の枠。 */
  getFigure: () => HTMLElement | null
  /** 図の題。ファイル名に使う。 */
  title?: string
}>) {
  const t = useTranslation()
  const [failed, setFailed] = useState(false)

  const save = async (event: MouseEvent<HTMLButtonElement>) => {
    const button = event.currentTarget
    const figure = getFigure()
    if (!figure) return
    try {
      // 保存するときだけ読み込み、図を最初に描くときの読み込みを増やさない
      const { toPng } = await import('html-to-image')
      const png = await toPng(figure, {
        // ダークの図の枠の色は半透明なので、画面と同じに見えるようページの色を下に敷く
        backgroundColor: getComputedStyle(document.body).backgroundColor,
        // backgroundColor は枠の背景にも書かれるので、枠には元の色を戻す
        style: { backgroundColor: getComputedStyle(figure).backgroundColor },
        pixelRatio: 2,
        // Noto Sans JP は文字の範囲ごとに 500 以上に分かれていて、埋め込むと 1 秒ほどかかるので、端末のフォントで描く
        skipFonts: true,
        filter: (node) => node !== button,
      })
      const link = document.createElement('a')
      link.href = png
      link.download = figureFileName(title)
      link.click()
    } catch {
      setFailed(true)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={save}
        aria-label={t('chat_figure_save')}
        title={t('chat_figure_save')}
        className={cn(
          'inline-flex shrink-0 items-center justify-center rounded-full',
          'border border-border glass hover:bg-secondary',
          'size-7 p-0',
          'text-secondary-foreground transition-colors hover:text-foreground'
        )}
      >
        <Download className="size-3.5" />
      </button>
      <Dialog open={failed} onOpenChange={setFailed}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('chat_figure_save_failed_title')}</DialogTitle>
            <DialogDescription>{t('chat_figure_save_failed_description')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{t('common_close')}</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
