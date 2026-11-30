import { useState } from 'react'
import { Check, ChevronRight, Loader2, Presentation } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n/messages'
import { usePlatform } from '@/lib/platform'
import type { ToolStep } from '../stores/chatStore'
import { getToolLabel } from './tool-labels'
import { slideDeckIdOf } from './tool-slide-deck'

export type ToolStepCollapsibleProps = {
  step: ToolStep
}

export function ToolStepCollapsible({ step }: ToolStepCollapsibleProps) {
  const t = useTranslation()
  const [expanded, setExpanded] = useState(false)
  const label = getToolLabel(step.toolName, step.status)
  const canExpand = step.status !== 'running'
  const { openSlideDeck } = usePlatform()
  const deckId = slideDeckIdOf(step)

  return (
    <div className="rounded-lg border border-border">
      <div className="flex items-center">
        <button
          onClick={() => canExpand && setExpanded(!expanded)}
          disabled={!canExpand}
          className={cn(
            'flex min-w-0 flex-1 items-center gap-2 px-3 py-2 text-left text-sm',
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
        {deckId && openSlideDeck && (
          <button
            type="button"
            onClick={() => openSlideDeck(deckId)}
            className="mr-2 flex shrink-0 items-center gap-1 rounded-md border border-border px-2 py-1 text-xs text-foreground transition-colors hover:bg-muted"
          >
            <Presentation className="size-3.5" />
            {t('chat_tool_open_slides')}
          </button>
        )}
      </div>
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
