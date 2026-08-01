import { AlertCircle, Check, Download, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { t } from '@/i18n/messages'

/**
 * 1 件の教材のダウンロード進行状態。
 *
 * 一覧 API は署名付きの取得 URL を返さないため、押した時点で URL を取り直してから
 * ダウンロードが始まる。待ち時間が見えないと「押したのに何も起きない」と受け取られるので、
 * 状態を UI に出す。
 */
export type MaterialDownloadState = 'idle' | 'queued' | 'downloading' | 'done' | 'error'

const STATE_ICON: Record<MaterialDownloadState, React.ReactNode> = {
  idle: <Download className="size-4" />,
  queued: <Download className="size-4 opacity-50" />,
  downloading: <Loader2 className="size-4 animate-spin" />,
  done: <Check className="size-4" />,
  error: <AlertCircle className="size-4" />,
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
      title={t(STATE_LABEL_KEY[state])}
      className={cn(
        'flex size-9 items-center justify-center rounded-lg transition-colors tap-target',
        'text-muted-foreground hover:bg-background hover:text-foreground',
        'disabled:cursor-default disabled:hover:bg-transparent',
        state === 'done' && 'text-primary',
        state === 'error' && 'text-destructive hover:text-destructive'
      )}
    >
      {STATE_ICON[state]}
    </button>
  )
}
