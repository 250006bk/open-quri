import type { ToolStep } from '../stores/chatStore'

/** デスクトップ版のスライドの道具（手元のバックエンドの slides/tools.py）と、表示名の種類。結果は deck_id を含む JSON の文字列 */
export const SLIDE_TOOLS = {
  write_slides: 'write',
  rewrite_slides: 'edit',
  edit_slides: 'edit',
  insert_slides: 'edit',
  delete_slides: 'edit',
  restore_slide_checkpoint: 'restore',
} as const

export function slideToolKind(
  toolName: string
): (typeof SLIDE_TOOLS)[keyof typeof SLIDE_TOOLS] | null {
  return Object.hasOwn(SLIDE_TOOLS, toolName)
    ? SLIDE_TOOLS[toolName as keyof typeof SLIDE_TOOLS]
    : null
}

/** スライドの道具が書き終えたスライドの ID。書いている途中や、変更しなかったとき（結果が JSON でない）は null */
export function slideDeckIdOf(step: ToolStep): string | null {
  if (slideToolKind(step.toolName) === null || step.status !== 'completed') return null
  const result = step.output?.result
  if (typeof result !== 'string') return null
  try {
    const parsed: unknown = JSON.parse(result)
    const deckId = (parsed as { deck_id?: unknown } | null)?.deck_id
    return typeof deckId === 'string' ? deckId : null
  } catch {
    return null
  }
}
