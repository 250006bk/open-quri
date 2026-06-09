import type { PromptInputContextItem } from '@/components/ui/prompt-input'

/** スコープ — スレッドの主軸コンテキスト（ScopePopover で選択） */
export type ScopeRef =
  | { type: 'course'; courseSlug: string; label: string }
  | { type: 'lecture'; courseSlug: string; lectureSlug: string; label: string }

/** コンテキスト参照 — メッセージに添付する補助コンテキスト（ContextPicker で選択） */
export type ContextReference =
  | { type: 'material'; materialId: string; label: string }
  | { type: 'probing_result'; probingResultId: string; label: string }

/** ContextReference → PromptInputContextItem */
export function toContextItem(ref: ContextReference): PromptInputContextItem {
  switch (ref.type) {
    case 'material':
      return { id: ref.materialId, title: ref.label }
    case 'probing_result':
      return { id: ref.probingResultId, title: ref.label }
  }
}
