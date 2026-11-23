import { Loader2 } from 'lucide-react'
import { useTranslation } from '@/i18n/messages'
import type { StreamingPhase } from '../stores/chatStore'

export type StreamingStatusProps = {
  phase: StreamingPhase
}

/** phase=null でも「考え中...」を出して進行中表示を途切れさせない。tool/generating は他の表示が担う。 */
export function StreamingStatus({ phase }: StreamingStatusProps) {
  const t = useTranslation()
  if (phase === 'tool' || phase === 'generating') return null

  return (
    <div className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" />
      <span>
        {phase === 'figure' ? t('chat_streaming_verifying_figure') : t('chat_streaming_thinking')}
      </span>
    </div>
  )
}
