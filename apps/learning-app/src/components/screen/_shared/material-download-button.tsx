import { AlertCircle, Check, Download, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n/messages'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { MaterialDownloadState, MaterialDownloadErrorReason } from '@/features/course'

// started のチェックは「保存を起動した」ことを示す。保存の完了は観測できないため、
// 「済み」と断定しない役目は読み上げラベル（ダウンロードを開始しました）が持つ
const STATE_ICON: Record<MaterialDownloadState, React.ReactNode> = {
  idle: <Download className="size-4" aria-hidden="true" />,
  queued: <Download className="size-4" aria-hidden="true" />,
  downloading: <Loader2 className="size-4 animate-spin" aria-hidden="true" />,
  started: <Check className="size-4" aria-hidden="true" />,
  error: <AlertCircle className="size-4" aria-hidden="true" />,
}

const STATE_LABEL_KEY = {
  idle: 'material_download_aria',
  queued: 'material_download_queued',
  downloading: 'material_download_preparing',
  started: 'material_download_started',
  error: 'material_download_error',
} as const

const ERROR_REASON_KEY = {
  unavailable: 'material_download_error_unavailable',
  network: 'material_download_error_network',
} as const

/**
 * 教材カードの右端に置くダウンロードボタン。
 * `state` に応じてアイコンと読み上げラベルが変わり、失敗時は押し直しで再試行できる。
 */
export function MaterialDownloadButton({
  state = 'idle',
  errorReason,
  onDownload,
}: {
  /** ダウンロード進行状態 */
  state?: MaterialDownloadState
  /** 失敗の理由。error 状態のときホバーで表示する（未指定なら汎用の失敗文言） */
  errorReason?: MaterialDownloadErrorReason
  /** ボタン押下時のコールバック */
  onDownload: () => void
}) {
  const t = useTranslation()
  const busy = state === 'downloading' || state === 'queued'
  const button = (
    <button
      type="button"
      // disabled 属性は focus 中の要素に付くと focus が body へ落ちて戻らないため、
      // キーボード利用者の位置を保つ目的で aria-disabled + クリック無視にしている
      onClick={busy ? undefined : onDownload}
      aria-disabled={busy || undefined}
      aria-label={t(STATE_LABEL_KEY[state])}
      className={cn(
        'rounded-full p-2 text-muted-foreground/50 transition-colors tap-target',
        'hover:bg-secondary hover:text-foreground dark:hover:bg-secondary/80',
        // disabled にしないぶん、hover の反応を打ち消して「押せない」を見た目でも伝える
        busy &&
          'text-muted-foreground cursor-not-allowed hover:bg-transparent dark:hover:bg-transparent hover:text-muted-foreground',
        state === 'started' && 'text-primary',
        state === 'error' && 'text-destructive hover:text-destructive'
      )}
    >
      {STATE_ICON[state]}
    </button>
  )

  if (state !== 'error') return button

  // 小さな赤アイコンだけでは理由が伝わらないため、失敗時だけホバーで理由を出す
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent>
        {t(errorReason != null ? ERROR_REASON_KEY[errorReason] : 'material_download_error')}
      </TooltipContent>
    </Tooltip>
  )
}
