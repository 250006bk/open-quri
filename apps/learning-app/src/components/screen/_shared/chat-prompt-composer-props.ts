import type { PromptInputContextItem } from '@/components/ui/prompt-input'

export type ChatPromptComposerProps = Readonly<{
  placeholder: string
  submitLabel: string
  promptSuggestions: string[]
  attachedContexts: PromptInputContextItem[]
  availableContexts: PromptInputContextItem[]
  onAttachContext?: (item: PromptInputContextItem) => void
  onDetachContext?: (id: string) => void
  onSubmit?: (value: string) => void
  onPromptSuggestionClick?: (text: string) => void
}>

type ChatPromptComposerSourceProps = Readonly<
  Partial<
    Pick<
      ChatPromptComposerProps,
      | 'promptSuggestions'
      | 'attachedContexts'
      | 'availableContexts'
      | 'onAttachContext'
      | 'onDetachContext'
      | 'onSubmit'
      | 'onPromptSuggestionClick'
    >
  >
>

export function createChatPromptComposerProps(
  source: ChatPromptComposerSourceProps,
  placeholder: string,
  submitLabel: string
): ChatPromptComposerProps {
  return {
    placeholder,
    submitLabel,
    promptSuggestions: source.promptSuggestions ?? [],
    attachedContexts: source.attachedContexts ?? [],
    availableContexts: source.availableContexts ?? [],
    onAttachContext: source.onAttachContext,
    onDetachContext: source.onDetachContext,
    onSubmit: source.onSubmit,
    onPromptSuggestionClick: source.onPromptSuggestionClick,
  }
}
