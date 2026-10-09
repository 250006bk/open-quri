import type { components } from '@quri/contracts/types'
import type { ContextReference } from '@/features/context'
import type { ChatMessage, Citation } from '../stores/chatStore'
import { mapServerTraceSteps } from '../stores/chatStore'

type ServerChatMessage = components['schemas']['ChatMessage']
type ServerCitation = components['schemas']['Citation']
type ServerContextReference = components['schemas']['ContextReference']

/**
 * サーバー ContextReference（snake_case）→ クライアント ContextReference に変換する。
 *
 * 契約（context.yaml の ContextReference）は label を持たないため、サーバーからは
 * 人間可読なラベルが来ない。ここでは識別子（material_id / probing_result_id）を
 * 仮の label に当てる。呼び出し側で既存ストアの label 情報があれば上書きして使うこと。
 */
export function serverReferenceToStore(ref: ServerContextReference): ContextReference {
  if (ref.type === 'material') {
    return {
      type: ref.type,
      materialId: ref.material_id,
      // 受信時の言語設定で選び直さず、記録された言語版（特定できなければ null）を保つ
      documentId: ref.document_id,
      label: ref.material_id,
    }
  }
  return { type: ref.type, probingResultId: ref.probing_result_id, label: ref.probing_result_id }
}

/** サーバー Citation → ストア Citation。 */
export function serverCitationToStore(c: ServerCitation): Citation {
  return {
    sourceType: c.source_type,
    mediaType: c.media_type,
    title: c.title,
    excerpt: c.excerpt,
    materialId: c.material_id,
    documentType: c.document_type,
    externalUrl: c.external_url,
    pageNumber: c.page_number,
    documentId: c.document_id,
    documentLocale: c.document_locale,
    revisionId: c.revision_id,
  }
}

/**
 * サーバー再取得後のメッセージ references へ、既知の表示用 label を復元する。
 *
 * 契約（ContextReference）は label を持たないため、serverReferenceToStore は
 * 識別子を仮 label に当てる。同一スレッドを再取得（スレッドを開き直したとき・
 * バージョン切替後）した際に、置き換え前のストアが同じ materialId /
 * probingResultId の label を知っていればそれを優先し、UUID 表示への
 * 劣化を防ぐ。別セッションの初回ロードでは既知 label が無いため復元されない
 * （教材名の解決は契約側の対応が必要。フォローアップ課題）。
 */
export function restoreReferenceLabels(
  messages: ChatMessage[],
  knownLabels: ReadonlyMap<string, string>
): ChatMessage[] {
  if (knownLabels.size === 0) return messages

  return messages.map((message) => {
    if (!message.references?.length) return message
    return {
      ...message,
      references: message.references.map((ref) => {
        const id = ref.type === 'material' ? ref.materialId : ref.probingResultId
        const label = knownLabels.get(id)
        return label ? { ...ref, label } : ref
      }),
    }
  })
}

export function collectKnownReferenceLabels(
  messages: ChatMessage[],
  knownLabels: ReadonlyMap<string, string> = new Map()
): ReadonlyMap<string, string> {
  const nextLabels = new Map(knownLabels)
  for (const message of messages) {
    for (const ref of message.references ?? []) {
      const id = ref.type === 'material' ? ref.materialId : ref.probingResultId
      if (ref.label !== id) nextLabels.set(id, ref.label)
    }
  }
  return nextLabels
}

/**
 * サーバー ChatMessage（snake_case）→ ストア ChatMessage（camelCase）に変換する。
 * 編集・バージョン切替に必要な sequence/sibling メタデータもここで付与する。
 * `selectThread` / `hydrateThread` / バージョン切替後の再取得で共通して使う。
 */
export function serverMessageToStore(m: ServerChatMessage): ChatMessage {
  return {
    id: m.id,
    role: m.role,
    content: m.content,
    timestamp: new Date(m.sent_at).getTime(),
    feedback: m.feedback,
    sequenceId: m.sequence_id,
    parentSequenceId: m.parent_sequence_id,
    siblingIndex: m.sibling_index,
    siblingCount: m.sibling_count,
    siblingSequenceIds: m.sibling_ids,
    ...(m.references?.length > 0 && { references: m.references.map(serverReferenceToStore) }),
    ...(m.citations?.length > 0 && { citations: m.citations.map(serverCitationToStore) }),
    ...(m.trace_steps?.length && {
      traceSteps: mapServerTraceSteps(m.trace_steps),
    }),
  }
}
