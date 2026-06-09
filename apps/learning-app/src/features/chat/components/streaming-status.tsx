import { Loader2 } from 'lucide-react'
import { t } from '@/i18n/messages'
import type { StreamingPhase } from '../stores/chatStore'

export type StreamingStatusProps = {
  phase: StreamingPhase
}

/**
 * ストリーミング中の reasoning フェーズで「考え中...」を表示するコンポーネント。
 * tool フェーズは {@link ToolStepCollapsible} の running 表示が担うため、
 * このコンポーネントは reasoning 専用とし、重複表示を避ける。
 */
export function StreamingStatus({ phase }: StreamingStatusProps) {
  if (phase !== 'reasoning') return null

  return (
    <div className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" />
      <span>{t('chat_streaming_thinking')}</span>
    </div>
  )
}
