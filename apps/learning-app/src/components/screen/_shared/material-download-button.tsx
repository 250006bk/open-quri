import { AlertCircle, Check, Download, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { t } from '@/i18n/messages'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { MaterialDownloadState, MaterialDownloadErrorReason } from '@/features/course'

// started のチェック（✓）が表すのは「押下を受け付けて保存を起動した」ことで、
// 保存が終わったことではない（転送はブラウザの管轄で完了を観測できない）。
// アイコンを idle と同じ形にすると「押したのに何も起きていない」と読めてしまうため、
// 形の変わるチェックで受け付けを示し、断定を避ける役目は読み上げラベル
// （material_download_started = ダウンロードを開始しました）に持たせている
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
 *
 * 教材閲覧ページを開かなくても、資料カードのその場で保存できるようにするための導線。
 * `state` に応じてアイコンと読み上げラベルが変わり、失敗時はもう一度押して再試行できる。
 * 失敗の理由はホバーの tooltip で伝える（クリックの意味は再試行のまま変えない）。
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
  const busy = state === 'downloading' || state === 'queued'
  const button = (
    <button
      type="button"
      // disabled 属性は focus 中の要素に付くと focus が body へ落ちて戻らない
      // （実ブラウザで実測）。キーボード利用者の位置を保つため aria-disabled +
      // クリック無視で「押せない」を表現する。実行中の再押下は待ち行列側でも
      // 重複除外されるため、二重ダウンロードは起きない
      onClick={busy ? undefined : onDownload}
      aria-disabled={busy || undefined}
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
        // opacity が掛け算になり、ほぼ不可視になっていた）。あわせて、focus を
        // 保つため disabled にしないぶん見た目まで「押せる」ままにならないよう、
        // hover の反応を打ち消し cursor で押せないことを伝える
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
