import { AlertCircle, Check, Download, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n/messages'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { MaterialDownloadState, MaterialDownloadErrorReason } from '@/features/course'

// started のチェックは保存の起動を示すだけ。完了は観測できないので、読み上げラベルで「開始しました」と伝える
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

export function MaterialDownloadButton({
  state = 'idle',
  errorReason,
  includedInArchive = false,
  onDownload,
}: {
  /** ダウンロード進行状態 */
  state?: MaterialDownloadState
  /** 一括対象中を除き、error状態のホバーとフォーカスで表示する失敗理由（未指定なら汎用文言） */
  errorReason?: MaterialDownloadErrorReason
  /** 一括保存の対象に含まれる間、個別保存を止める */
  includedInArchive?: boolean
  /** ボタン押下時のコールバック */
  onDownload: () => void
}) {
  const t = useTranslation()
  const busy = includedInArchive || state === 'downloading' || state === 'queued'
  const displayState = includedInArchive && state === 'error' ? 'idle' : state
  const button = (
    <button
      type="button"
      // disabled 属性だと focus が body へ落ちて戻らないため、aria-disabled + クリック無視で focus 位置を保つ
      onClick={busy ? undefined : onDownload}
      aria-disabled={busy || undefined}
      aria-label={t(
        includedInArchive && displayState === 'idle'
          ? 'material_download_included_in_archive'
          : STATE_LABEL_KEY[displayState]
      )}
      className={cn(
        'rounded-full p-2 text-muted-foreground/50 transition-colors tap-target',
        'hover:bg-secondary hover:text-foreground dark:hover:bg-secondary/80',
        // disabled にしないぶん、hover の反応を打ち消して「押せない」を見た目でも伝える
        busy &&
          'text-muted-foreground cursor-not-allowed hover:bg-transparent dark:hover:bg-transparent hover:text-muted-foreground',
        displayState === 'started' && 'text-primary',
        !busy && state === 'error' && 'text-destructive hover:text-destructive'
      )}
    >
      {STATE_ICON[displayState]}
    </button>
  )

  // 操作できない理由や失敗理由を、ホバーとフォーカスでも伝える。
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      {(includedInArchive || state === 'error') && (
        <TooltipContent>
          {t(
            includedInArchive
              ? 'material_download_included_in_archive'
              : errorReason != null
                ? ERROR_REASON_KEY[errorReason]
                : 'material_download_error'
          )}
        </TooltipContent>
      )}
    </Tooltip>
  )
}
