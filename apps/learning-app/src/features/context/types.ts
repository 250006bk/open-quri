import type { PromptInputContextItem } from '@/components/ui/prompt-input'

/** スコープ — スレッドの主軸コンテキスト（ScopePopover で選択） */
export type ScopeRef =
  | { type: 'course'; courseSlug: string; label: string }
  | { type: 'lecture'; courseSlug: string; lectureSlug: string; label: string }

/** コンテキスト参照 — メッセージに添付する補助コンテキスト（ContextPicker で選択） */
export type ContextReference =
  | {
      type: 'material'
      materialId: string
      /**
       * 添付した言語版（document）の ID。添付時に表示していた版へ固定し、送信前後の言語設定では
       * 選び直さない。旧サーバーの応答では undefined、サーバーが参照先を特定できなかった参照は null。
       */
      documentId?: string | null
      label: string
    }
  | { type: 'probing_result'; probingResultId: string; label: string }

/**
 * 添付して送れる参照か。サーバーが固定先を特定できなかった教材参照（`documentId: null`）は利用不可で、
 * 添付状態に残すと、画面には出ているのに送信では黙って除かれる食い違いになる。
 * 省いて送ると、サーバーが言語設定で別の版へ選び直すか 422 で拒否するため、再送もしない。
 */
export function isAttachableReference(ref: ContextReference): boolean {
  return ref.type !== 'material' || ref.documentId !== null
}

/**
 * ContextPicker で選んだ教材 → 教材添付参照。
 *
 * 選んだ時点で一覧に表示していた言語版（`documentId`）をここで固定する。送信時に一覧から
 * 引き直すと、添付後に言語設定を変えた場合に別の言語版へ付け替わってしまう。
 */
export function toMaterialReference(item: PromptInputContextItem): ContextReference {
  return {
    type: 'material',
    materialId: item.id,
    ...(item.documentId != null && { documentId: item.documentId }),
    label: item.title,
  }
}

/** ContextReference → PromptInputContextItem */
export function toContextItem(ref: ContextReference): PromptInputContextItem {
  switch (ref.type) {
    case 'material':
      return { id: ref.materialId, title: ref.label }
    case 'probing_result':
      return { id: ref.probingResultId, title: ref.label }
  }
}
