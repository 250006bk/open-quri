import { useCallback, useState } from 'react'
import { useClient } from '@/lib/api-context'
import { t } from '@/i18n/messages'
import { useChatStore } from '../stores/chatStore'

const EMPTY_PENDING_FEEDBACK_MESSAGE_IDS = new Set<string>()

export type UseMessageFeedbackOptions = {
  /** 対象スレッド。未確定（undefined）のあいだは保存しない。 */
  threadId: string | undefined
  /** 楽観更新の前に、サーバー表示中のスレッドをストアへ復元する。 */
  ensureStoreThread?: () => void
}

export type UseMessageFeedbackResult = {
  /** フィードバックを更新する。next=null は解除。 */
  handleFeedback: (messageId: string, next: 'good' | 'bad' | null) => Promise<void>
  /** 保存中のメッセージ ID 集合。該当メッセージの Good/Bad ボタンは disabled にする。 */
  pendingFeedbackMessageIds: ReadonlySet<string>
  /** 保存失敗時のエラーメッセージ（成功・未操作なら null）。 */
  feedbackError: string | null
  dismissFeedbackError: () => void
}

/** Good/Bad フィードバックを楽観更新し、失敗時は元に戻す。 */
export function useMessageFeedback({
  threadId,
  ensureStoreThread,
}: UseMessageFeedbackOptions): UseMessageFeedbackResult {
  const client = useClient()
  const [pendingFeedbackByThread, setPendingFeedbackByThread] = useState<Map<string, Set<string>>>(
    () => new Map()
  )
  const pendingFeedbackMessageIds = threadId
    ? (pendingFeedbackByThread.get(threadId) ?? EMPTY_PENDING_FEEDBACK_MESSAGE_IDS)
    : EMPTY_PENDING_FEEDBACK_MESSAGE_IDS
  const [feedbackErrorsByThread, setFeedbackErrorsByThread] = useState<Map<string, string>>(
    () => new Map()
  )

  const [resetThreadId, setResetThreadId] = useState(threadId)
  const feedbackError =
    resetThreadId === threadId && threadId ? (feedbackErrorsByThread.get(threadId) ?? null) : null
  if (resetThreadId !== threadId) {
    setResetThreadId(threadId)
    setFeedbackErrorsByThread(new Map())
  }

  const handleFeedback = useCallback(
    async (messageId: string, next: 'good' | 'bad' | null) => {
      if (!threadId) return
      // 同一メッセージの連打を抑止しているため、ロールバック時に後発処理と競合しない
      if (pendingFeedbackMessageIds.has(messageId)) return

      ensureStoreThread?.()
      const entry = useChatStore.getState().threads.get(threadId)
      const previous = entry?.messages.find((m) => m.id === messageId)?.feedback ?? null

      useChatStore.getState().setMessageFeedback(threadId, messageId, next)
      setFeedbackErrorsByThread((current) => {
        const updated = new Map(current)
        updated.delete(threadId)
        return updated
      })
      setPendingFeedbackByThread((current) => {
        const updated = new Map(current)
        const threadPending = new Set(updated.get(threadId))
        threadPending.add(messageId)
        updated.set(threadId, threadPending)
        return updated
      })

      try {
        // 成否は response.ok で判定する。openapi-fetch の error は「読み取ったエラー本文」で、
        // 本文が空の 5xx では空文字（falsy）になり、error だけを見ると失敗を取りこぼす。
        if (next === null) {
          const { response } = await client.DELETE('/v1/messages/{message_id}/feedback', {
            params: { path: { message_id: messageId } },
          })
          if (!response.ok) throw new Error(`DELETE feedback failed: ${response.status}`)
        } else {
          const { response } = await client.PUT('/v1/messages/{message_id}/feedback', {
            params: { path: { message_id: messageId } },
            body: { type: next },
          })
          if (!response.ok) throw new Error(`PUT feedback failed: ${response.status}`)
        }
      } catch (err) {
        console.error('フィードバックの保存に失敗しました', err)
        useChatStore.getState().setMessageFeedback(threadId, messageId, previous)
        setFeedbackErrorsByThread((current) =>
          new Map(current).set(threadId, t('chat_feedback_save_error'))
        )
      } finally {
        setPendingFeedbackByThread((current) => {
          const updated = new Map(current)
          const threadPending = new Set(updated.get(threadId))
          threadPending.delete(messageId)
          if (threadPending.size === 0) updated.delete(threadId)
          else updated.set(threadId, threadPending)
          return updated
        })
      }
    },
    [threadId, client, ensureStoreThread, pendingFeedbackMessageIds]
  )

  const dismissFeedbackError = useCallback(() => {
    if (!threadId) return
    setFeedbackErrorsByThread((current) => {
      const updated = new Map(current)
      updated.delete(threadId)
      return updated
    })
  }, [threadId])

  return { handleFeedback, pendingFeedbackMessageIds, feedbackError, dismissFeedbackError }
}
