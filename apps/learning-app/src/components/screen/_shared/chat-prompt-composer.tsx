import { ArrowUp } from 'lucide-react'

import {
  PromptInput,
  PromptInputActions,
  PromptInputContextChips,
  PromptInputContextPicker,
  PromptInputSubmit,
  PromptInputTextarea,
} from '@/components/ui/prompt-input'
import type { PromptInputContextItem } from '@/components/ui/prompt-input'
import { ChatSuggestion, ChatSuggestions } from '@/components/ui/chat-suggestion'

export type ChatPromptComposerProps = {
  placeholder: string
  submitLabel: string
  promptSuggestions: string[]
  attachedContexts: PromptInputContextItem[]
  availableContexts: PromptInputContextItem[]
  onAttachContext?: (item: PromptInputContextItem) => void
  onDetachContext?: (id: string) => void
  onSubmit?: (value: string) => void
  onPromptSuggestionClick?: (text: string) => void
}

export function ChatPromptComposer({
  placeholder,
  submitLabel,
  promptSuggestions,
  attachedContexts,
  availableContexts,
  onAttachContext,
  onDetachContext,
  onSubmit,
  onPromptSuggestionClick,
}: ChatPromptComposerProps) {
  return (
    <div className="space-y-4">
      {promptSuggestions.length > 0 && (
        <ChatSuggestions className="justify-center">
          {promptSuggestions.map((text) => (
            <ChatSuggestion key={text} onClick={() => onPromptSuggestionClick?.(text)}>
              {text}
            </ChatSuggestion>
          ))}
        </ChatSuggestions>
      )}
      <PromptInput
        onSubmit={(event) => {
          event.preventDefault()
          const textarea = event.currentTarget.querySelector('textarea')
          if (textarea?.value && onSubmit) {
            onSubmit(textarea.value)
          }
        }}
      >
        <PromptInputContextChips items={attachedContexts} onRemove={onDetachContext} />
        <PromptInputTextarea placeholder={placeholder} />
        <PromptInputActions>
          <PromptInputContextPicker
            attached={attachedContexts}
            available={availableContexts}
            onAttach={onAttachContext}
            onDetach={onDetachContext}
          />
          <PromptInputSubmit>
            <ArrowUp className="size-4" />
            <span className="sr-only">{submitLabel}</span>
          </PromptInputSubmit>
        </PromptInputActions>
      </PromptInput>
    </div>
  )
}
