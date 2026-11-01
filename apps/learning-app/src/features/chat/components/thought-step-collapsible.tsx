import { useState } from 'react'
import { Brain, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n/messages'

export type ThoughtStepCollapsibleProps = {
  content: string
}

/**
 * 推論ステップの折りたたみ表示コンポーネント。
 * ヘッダーに「考えました」、展開時に推論テキストを表示する。
 */
export function ThoughtStepCollapsible({ content }: ThoughtStepCollapsibleProps) {
  const t = useTranslation()
  const [expanded, setExpanded] = useState(false)

  return (
    <div className="rounded-lg border border-border">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm cursor-pointer hover:bg-muted/50"
      >
        <Brain className="size-4 shrink-0 text-muted-foreground" />
        <span className="flex-1 text-muted-foreground">{t('chat_thought_step_title')}</span>
        <ChevronRight
          className={cn(
            'size-3.5 shrink-0 text-muted-foreground transition-transform',
            expanded && 'rotate-90'
          )}
        />
      </button>
      {expanded && (
        <div className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
          <pre className="max-h-60 overflow-auto whitespace-pre-wrap rounded bg-muted/50 p-2">
            {content}
          </pre>
        </div>
      )}
    </div>
  )
}
