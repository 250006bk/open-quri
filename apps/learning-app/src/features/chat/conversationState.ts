import type { StreamingState, ThreadEntry } from './stores/chatStore'

type OperationErrorSource = {
  /** null なら「このエラーは出ていない」。 */
  message: string | null
  onDismiss: () => void
}

/** 操作失敗ダイアログの枠は 1 つなので、講師への質問の失敗をフィードバックの失敗より先に出す。 */
export function toOperationError(
  instructorQuestion: OperationErrorSource,
  feedback: OperationErrorSource
): { message: string; onDismiss: () => void } | null {
  if (instructorQuestion.message !== null) {
    return { message: instructorQuestion.message, onDismiss: instructorQuestion.onDismiss }
  }
  if (feedback.message !== null) {
    return { message: feedback.message, onDismiss: feedback.onDismiss }
  }
  return null
}

/** 両ページが同じ形の props を渡せるよう、ストア形状からの変換をここ 1 か所に置く。 */
export function toStreamingStatus(thread: ThreadEntry | undefined): StreamingState {
  return { phase: thread?.streamingPhase ?? null, toolSteps: thread?.toolSteps ?? [] }
}
