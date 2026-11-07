import { useState } from 'react'
import { Check, ChevronRight, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n/messages'
import type { ToolStep } from '../stores/chatStore'
import { getToolLabel } from './tool-labels'

export type ToolStepCollapsibleProps = {
  step: ToolStep
}

/**
 * ツール呼び出しステップの折りたたみ表示コンポーネント。
 * ヘッダーにステータスアイコン + ツール名、展開時に入力/出力の詳細を表示する。
 */
export function ToolStepCollapsible({ step }: ToolStepCollapsibleProps) {
  const t = useTranslation()
  const [expanded, setExpanded] = useState(false)
  const label = getToolLabel(step.toolName, step.status)
  const canExpand = step.status !== 'running'

  return (
    <div className="rounded-lg border border-border">
      <button
        onClick={() => canExpand && setExpanded(!expanded)}
        disabled={!canExpand}
        className={cn(
          'flex w-full items-center gap-2 px-3 py-2 text-left text-sm',
          canExpand && 'cursor-pointer hover:bg-muted/50',
          !canExpand && 'cursor-default'
        )}
      >
        {step.status === 'running' && (
          <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" />
        )}
        {step.status === 'completed' && <Check className="size-4 shrink-0 text-emerald-500" />}
        <span className="flex-1 text-muted-foreground">{label}</span>
        {canExpand && (
          <ChevronRight
            className={cn(
              'size-3.5 shrink-0 text-muted-foreground transition-transform',
              expanded && 'rotate-90'
            )}
          />
        )}
      </button>
      {expanded && canExpand && (
        <div className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
          {step.input && (
            <div className="mb-2">
              <div className="mb-1 font-medium text-foreground/70">
                {t('chat_tool_step_input_heading')}
              </div>
              <pre className="overflow-x-auto rounded bg-muted/50 p-2">
                {JSON.stringify(step.input, null, 2)}
              </pre>
            </div>
          )}
          {step.output && (
            <div>
              <div className="mb-1 font-medium text-foreground/70">
                {t('chat_tool_step_output_heading')}
              </div>
              <pre className="max-h-40 overflow-auto rounded bg-muted/50 p-2">
                {JSON.stringify(step.output, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
