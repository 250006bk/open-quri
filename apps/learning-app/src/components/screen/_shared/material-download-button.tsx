import { AlertCircle, Check, Download, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { t } from '@/i18n/messages'
import type { MaterialDownloadState } from '@/features/course'

const STATE_ICON: Record<MaterialDownloadState, React.ReactNode> = {
  idle: <Download className="size-4" aria-hidden="true" />,
  queued: <Download className="size-4" aria-hidden="true" />,
  downloading: <Loader2 className="size-4 animate-spin" aria-hidden="true" />,
  done: <Check className="size-4" aria-hidden="true" />,
  error: <AlertCircle className="size-4" aria-hidden="true" />,
}

const STATE_LABEL_KEY = {
  idle: 'material_download_aria',
  queued: 'material_download_queued',
  downloading: 'material_download_preparing',
  done: 'material_download_done',
  error: 'material_download_error',
} as const

/**
 * 教材カードの右端に置くダウンロードボタン。
 *
 * 教材閲覧ページを開かなくても、資料カードのその場で保存できるようにするための導線。
 * `state` に応じてアイコンと読み上げラベルが変わり、失敗時はもう一度押して再試行できる。
 */
export function MaterialDownloadButton({
  state = 'idle',
  onDownload,
}: {
  /** ダウンロード進行状態 */
  state?: MaterialDownloadState
  /** ボタン押下時のコールバック */
  onDownload: () => void
}) {
  const busy = state === 'downloading' || state === 'queued'
  return (
    <button
      type="button"
      onClick={onDownload}
      disabled={busy}
      aria-label={t(STATE_LABEL_KEY[state])}
      className={cn(
        // hover の背景は ghost ボタン（ui/button.tsx）と同じトークン。カード内に置かれる
        // 前提のボタンなので、カード本体とは独立した押下領域であることを背景で示す。
        // 常時はさらに控えめな色（スケジュール一覧の補助テキストと同じ
        // text-muted-foreground/50）にし、ホバーで foreground まで濃くする
        'rounded-full p-2 text-muted-foreground/50 transition-colors tap-target',
        'hover:bg-secondary hover:text-foreground dark:hover:bg-secondary/80',
        // 順番待ち・処理中は押した直後の唯一のフィードバックなので、opacity で
        // 薄めず常時色より一段濃くして見えるようにする（薄い常時色 × disabled の
        // opacity が掛け算になり、ほぼ不可視になっていた）
        busy && 'text-muted-foreground',
        state === 'done' && 'text-primary',
        state === 'error' && 'text-destructive hover:text-destructive'
      )}
    >
      {STATE_ICON[state]}
    </button>
  )
}
