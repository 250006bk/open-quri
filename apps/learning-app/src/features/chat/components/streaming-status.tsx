import { Loader2 } from 'lucide-react'
import { useTranslation } from '@/i18n/messages'
import type { StreamingPhase } from '../stores/chatStore'

export type StreamingStatusProps = {
  phase: StreamingPhase
}

/**
 * ストリーミング中に「考え中...」を表示するコンポーネント。
 *
 * reasoning フェーズに加え、phase が null（ツール実行完了〜次のイベント――次のツール
 * 呼び出しや最初のテキストトークン――が届くまでの間など、まだ何も進行中表示が無い状態）
 * でも同じ表示を出し、応答ターンが完了するまで進行中表示が途切れないようにする。
 * figure フェーズ（サーバーが図を見直し終えるまで本文を止めている間）は「図を描いています…」を出す。
 * tool フェーズは {@link ToolStepCollapsible} の running 表示が、generating フェーズは
 * 応答本文のストリーミング自体が進行を示すため、このコンポーネントは何も表示しない
 * （重複表示を避ける）。
 */
export function StreamingStatus({ phase }: StreamingStatusProps) {
  const t = useTranslation()
  if (phase === 'tool' || phase === 'generating') return null

  return (
    <div className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" />
      <span>
        {phase === 'figure' ? t('chat_streaming_drawing_figure') : t('chat_streaming_thinking')}
      </span>
    </div>
  )
}
