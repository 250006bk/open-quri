import type { ToolStep } from '../stores/chatStore'

/** 終わったツールの結果（JSON のオブジェクト）。動いている途中や、JSON のオブジェクトでないときは null */
export function toolResultOf(step: ToolStep): Record<string, unknown> | null {
  const result = step.output?.result
  if (step.status !== 'completed' || typeof result !== 'string') return null
  try {
    const parsed: unknown = JSON.parse(result)
    return typeof parsed === 'object' && parsed !== null
      ? (parsed as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}
