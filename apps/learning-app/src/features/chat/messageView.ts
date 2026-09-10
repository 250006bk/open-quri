import type { components } from '@quri/contracts/types'
import type { CitationSourceItem } from '@/components/ui/citation-sources'
import type { ChatMessage as StoreChatMessage } from './stores/chatStore'
import { mapServerTraceSteps } from './stores/chatStore'
import type { ChatMessageItem } from './types'

type ServerChatMessage = components['schemas']['ChatMessage']
type ServerCitation = components['schemas']['Citation']

/** 表示層は sourceType / mediaType を使わないため、CitationSourceItem の必要フィールドのみに落とす。 */
function storeCitationToItem(
  c: NonNullable<StoreChatMessage['citations']>[number]
): CitationSourceItem {
  return {
    title: c.title,
    excerpt: c.excerpt,
    materialId: c.materialId,
    documentType: c.documentType,
    externalUrl: c.externalUrl,
    pageNumber: c.pageNumber,
  }
}

export function serverCitationToItem(c: ServerCitation): CitationSourceItem {
  return {
    title: c.title,
    excerpt: c.excerpt,
    materialId: c.material_id,
    documentType: c.document_type,
    externalUrl: c.external_url,
    pageNumber: c.page_number,
  }
}

/** ストアのメッセージ型 → 画面表示用 ChatMessageItem。feedback は store 側が optional のため null 正規化する。 */
export function toChatMessageItemFromStore(m: StoreChatMessage): ChatMessageItem {
  return {
    id: m.id,
    role: m.role,
    content: m.content,
    feedback: m.feedback ?? null,
    ...(m.citations &&
      m.citations.length > 0 && { citations: m.citations.map(storeCitationToItem) }),
    ...(m.traceSteps?.length && { traceSteps: m.traceSteps }),
  }
}

/** サーバー型 → 画面表示用 ChatMessageItem。サーバー側は feedback が required のため正規化不要。 */
export function toChatMessageItemFromServer(m: ServerChatMessage): ChatMessageItem {
  return {
    id: m.id,
    role: m.role,
    content: m.content,
    feedback: m.feedback,
    ...(m.citations.length > 0 && { citations: m.citations.map(serverCitationToItem) }),
    ...(m.trace_steps?.length && { traceSteps: mapServerTraceSteps(m.trace_steps) }),
  }
}
