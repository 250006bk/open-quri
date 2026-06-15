/**
 * useChatStream - カスタムSSEフック
 *
 * useClient() 経由の認証済みクライアントで SSE ストリーミングを受信し、
 * メッセージとストリーミング状態は chatStore.threads Map でスレッドごとに管理する。
 * isLoading 等は trackingThreadId のスレッド status から導出する。
 *
 * SSE イベントスキーマ SSOT: packages/contracts/sse/
 */
import { useCallback, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { ChatStreamEvent } from '@quri/contracts/sse'
import { useClient } from '@/lib/api-context'
import type { ScopeRef, ContextReference } from '@/features/context'
import { t } from '@/i18n/messages'
import { generateId, mapServerTraceSteps, useChatStore } from '../stores/chatStore'

export function useChatStream(trackingThreadId?: string) {
  const client = useClient()
  const queryClient = useQueryClient()
  const abortRef = useRef<AbortController | null>(null)

  // スレッドの状態から導出
  const threadEntry = useChatStore((state) =>
    trackingThreadId ? state.threads.get(trackingThreadId) : undefined
  )
  const threadStatus = threadEntry?.status ?? 'idle'
  const error = threadEntry?.error ?? null

  // ScopeRef の camelCase フィールドを snake_case に変換
  const serializeScope = (scope: ScopeRef) => {
    if (scope.type === 'course') {
      return { type: scope.type, course_slug: scope.courseSlug, label: scope.label }
    }
    return {
      type: scope.type,
      course_slug: scope.courseSlug,
      lecture_slug: scope.lectureSlug,
      label: scope.label,
    }
  }

  // ContextReference の camelCase フィールドを snake_case に変換
  const serializeReference = (ref: ContextReference) => {
    if (ref.type === 'material') {
      return { type: ref.type, material_id: ref.materialId, label: ref.label }
    }
    return { type: ref.type, probing_result_id: ref.probingResultId, label: ref.label }
  }

  /** SSEストリーミングをバックグラウンドで実行する内部関数 */
  const streamInBackground = useCallback(
    async (
      currentKey: string,
      body: Record<string, unknown>,
      controller: AbortController,
      onThreadConfirmed?: (realThreadId: string) => void
    ) => {
      try {
        const { response } = await client.POST('/v1/chat', {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          body: body as any,
          parseAs: 'stream',
          signal: controller.signal,
        })

        if (!response.ok) {
          throw new Error(`Chat API error: ${response.status}`)
        }

        const reader = response.body?.getReader()
        if (!reader) throw new Error('No response body')

        try {
          const decoder = new TextDecoder()
          let buffer = ''
          let key = currentKey
          // BE の SSE `start` イベントで配信される messageId を保持する。
          // `text-start` 時点で assistant メッセージの id として採用し、
          // DB の messages.external_id と一致させる（feedback API 404 対策）。
          let pendingAssistantMessageId: string | null = null

          while (true) {
            const { done, value } = await reader.read()
            if (done) break

            buffer += decoder.decode(value, { stream: true })

            // SSE行分割: "data: <json>\n\n"
            const lines = buffer.split('\n\n')
            buffer = lines.pop() ?? ''

            for (const line of lines) {
              if (!line.startsWith('data: ')) continue
              const payload = line.slice(6)
              if (payload === '[DONE]') continue

              try {
                const event = JSON.parse(payload) as ChatStreamEvent
                const store = useChatStore.getState()

                // data-thread が来ない場合、key は requestToken のまま残り
                // confirmThread が呼ばれないためスレッド確定は行われない。
                // （BE側の fallback パスで thread_id 未確定時に発生しうる）
                if (event.type === 'start') {
                  pendingAssistantMessageId = event.messageId
                } else if (event.type === 'data-thread') {
                  store.confirmThread(key, event.data.threadId)
                  key = event.data.threadId
                  // catch/finally が実スレッド側を操作できるよう即時同期
                  currentKey = key
                  onThreadConfirmed?.(event.data.threadId)
                } else if (event.type === 'start-step') {
                  // 内部 reasoning を出さないモデル向けのフォールバック:
                  // ステップ開始時にまず "考え中..." を表示し、後続の reasoning/tool/text
                  // イベントで上書きされるまで保つ
                  store.setStreamingPhase(key, 'reasoning')
                } else if (event.type === 'reasoning-start') {
                  store.setStreamingPhase(key, 'reasoning')
                } else if (event.type === 'reasoning-end') {
                  store.setStreamingPhase(key, null)
                } else if (event.type === 'tool-input-start') {
                  store.setStreamingPhase(key, 'tool')
                  store.addToolStep(key, {
                    toolCallId: event.toolCallId,
                    toolName: event.toolName,
                    status: 'running',
                  })
                } else if (event.type === 'tool-input-available') {
                  store.updateToolStep(key, event.toolCallId, {
                    input: event.input,
                  })
                } else if (event.type === 'tool-output-available') {
                  store.updateToolStep(key, event.toolCallId, {
                    status: 'completed',
                    output: event.output,
                  })
                  store.setStreamingPhase(key, null)
                } else if (event.type === 'text-start') {
                  if (pendingAssistantMessageId === null) {
                    // BE 契約では start が text-start より前に必ず配信される。
                    // ここに来るのは BE のバグか fallback パスで、messageId 不在では
                    // フィードバック 404 を招くため assistant message の追加は行わない。
                    // ユーザーに無反応のまま終わらせず、error イベントと同じ経路で
                    // エラー dialog を出す（frontend/error-handling.md の方針に従う）。
                    console.error(
                      '[SSE protocol] text-start received without preceding start event'
                    )
                    store.setThreadError(key, t('chat_stream_unexpected_error'))
                    continue
                  }
                  store.setStreamingPhase(key, 'generating')
                  store.startAssistantMessage(key, pendingAssistantMessageId)
                } else if (event.type === 'text-delta') {
                  store.appendDelta(key, event.delta)
                } else if (event.type === 'error') {
                  // エラー時は text-start で追加された空の assistant メッセージを除去
                  store.removeLastEmptyAssistantMessage(key)
                  const message =
                    event.errorCode === 'generation_failed'
                      ? t('chat_stream_generation_error')
                      : t('chat_stream_unexpected_error')
                  console.error(`[SSE error] code=${event.errorCode} text=${event.errorText}`)
                  store.setThreadError(key, message)
                } else if (event.type === 'source-document') {
                  store.addCitation(key, {
                    sourceType: event.sourceType,
                    mediaType: event.mediaType,
                    title: event.title,
                    excerpt: event.excerpt,
                    materialId: event.materialId,
                    documentType: event.documentType,
                    externalUrl: event.externalUrl ?? null,
                    pageNumber: event.pageNumber,
                  })
                } else if (event.type === 'finish') {
                  store.finalizeToolSteps(key)
                }
              } catch (e) {
                console.error('SSE JSON パース失敗:', e)
              }
            }
          }
        } finally {
          reader.cancel().catch(() => {})
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          // ユーザーによる中断
        } else {
          const message = err instanceof Error ? err.message : String(err)
          useChatStore.getState().setThreadError(currentKey, message)
        }
      } finally {
        useChatStore.getState().setThreadStatus(currentKey, 'idle')
        abortRef.current = null

        // スレッド一覧のみinvalidate
        await queryClient.invalidateQueries({ queryKey: ['get', '/v1/threads'] })
      }
    },
    [client, queryClient]
  )

  /**
   * メッセージを送信する。
   * requestToken を即座に返し、SSE ストリーミングはバックグラウンドで実行する。
   */
  const sendMessage = useCallback(
    (
      text: string,
      options?: {
        threadId?: string
        scope?: ScopeRef | null
        references?: ContextReference[]
        onThreadConfirmed?: (realThreadId: string) => void
      }
    ): string => {
      const requestToken = generateId()
      const store = useChatStore.getState()

      const userMessage = {
        id: generateId(),
        role: 'user' as const,
        content: text,
        timestamp: Date.now(),
      }

      // threadId 指定 → 既存スレッドに送信、未指定 → 新規スレッド作成
      const resolvedThreadId = options?.threadId ?? null
      const isExistingThread = resolvedThreadId !== null && store.threads.has(resolvedThreadId)

      let currentKey: string

      if (isExistingThread) {
        currentKey = resolvedThreadId!
        store.appendMessage(currentKey, userMessage)
      } else {
        currentKey = requestToken
        store.setMessages(currentKey, [userMessage])
        if (options?.scope != null) {
          store.setScope(currentKey, options.scope)
        }
        if (options?.references != null) {
          for (const ref of options.references) {
            store.addReference(currentKey, ref)
          }
        }
      }

      const controller = new AbortController()
      abortRef.current = controller
      useChatStore.getState().setThreadError(currentKey, null)
      useChatStore.getState().setThreadStatus(currentKey, 'streaming')

      const body = {
        thread_id: isExistingThread ? resolvedThreadId : undefined,
        message: text,
        request_token: requestToken,
        // 既存スレッドにはスコープを送らない（400エラー回避）
        ...(!isExistingThread &&
          options?.scope != null && { scope: serializeScope(options.scope) }),
        ...(options?.references != null &&
          options.references.length > 0 && {
            references: options.references.map(serializeReference),
          }),
      }

      // SSE ストリーミングをバックグラウンドで開始（await しない）
      streamInBackground(currentKey, body, controller, options?.onThreadConfirmed)

      return requestToken
    },
    [streamInBackground]
  )

  const stop = useCallback(() => {
    abortRef.current?.abort()
  }, [])

  /** 既存スレッドを選択し、未ロードならサーバーから取得してhydrateする */
  const selectThread = useCallback(
    async (threadId: string) => {
      if (!useChatStore.getState().threads.has(threadId)) {
        const { data } = await client.GET('/v1/threads/{thread_id}', {
          params: { path: { thread_id: threadId } },
        })
        if (data) {
          const messages = data.messages.map((m) => ({
            id: m.id,
            role: m.role,
            content: m.content,
            timestamp: new Date(m.sent_at).getTime(),
            feedback: m.feedback,
            ...(m.citations &&
              m.citations.length > 0 && {
                citations: m.citations.map((c) => ({
                  sourceType: c.source_type as 'material',
                  mediaType: c.media_type,
                  title: c.title,
                  excerpt: c.excerpt,
                  materialId: c.material_id,
                  documentType: c.document_type,
                  externalUrl: c.external_url,
                  pageNumber: c.page_number ?? undefined,
                })),
              }),
            ...(m.trace_steps &&
              m.trace_steps.length > 0 && {
                traceSteps: mapServerTraceSteps(m.trace_steps),
              }),
          }))
          useChatStore.getState().setMessages(threadId, messages)
        }
      }
    },
    [client]
  )

  return {
    error,
    sendMessage,
    stop,
    selectThread,
    isLoading: threadStatus === 'streaming',
  }
}
