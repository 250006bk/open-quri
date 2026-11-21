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
import type { components } from '@quri/contracts/types'
import { useClient } from '@/lib/api-context'
import { isAttachableReference, type ScopeRef, type ContextReference } from '@/features/context'
import { t } from '@/i18n/messages'
import { useLocaleStore } from '@/stores/localeStore'
import { generateId, useChatStore, type ChatMessage } from '../stores/chatStore'
import {
  collectKnownReferenceLabels,
  restoreReferenceLabels,
  serverMessageToStore,
} from '../lib/server-mappers'
import {
  formatWeeklyUsageLimitResetTime,
  nextWeeklyUsageLimitResetAt,
} from '../utils/weeklyUsageLimitReset'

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

  // ContextReference の camelCase フィールドを snake_case に変換。
  // label はクライアント表示用で契約（ContextReference）に無いため送らない。
  const serializeReference = (ref: ContextReference) => {
    if (ref.type === 'material') {
      return {
        type: ref.type,
        material_id: ref.materialId,
        // ドキュメントを指定するか省略する。null は応答でだけ現れる値で、リクエストでは使えない
        ...(ref.documentId != null && { document_id: ref.documentId }),
      }
    }
    return { type: ref.type, probing_result_id: ref.probingResultId }
  }

  /**
   * サーバーから thread 詳細を取得し、sequence/sibling メタデータ付きでストアへ反映する。
   * 未ロードのスレッドを開くときの hydrate 用。送信したターンのメタデータは
   * ストリームの `data-sequence` で付くため、この経路は送信後には通らない。
   */
  const loadThreadMessages = useCallback(
    async (threadId: string): Promise<void> => {
      const { data, error } = await client.GET('/v1/threads/{thread_id}', {
        params: { path: { thread_id: threadId } },
      })
      // openapi-fetch は 404/500 で throw せず { error } を返す。取得できなければ
      // hydrate しない（サーバー由来の描画にフォールバックする）。
      if (error || !data) return
      // 契約に label が無いため、再取得で仮 label（UUID）になった参照へ既知 label を復元する
      const previousMessages = useChatStore.getState().threads.get(threadId)?.messages ?? []
      const messages = restoreReferenceLabels(
        data.messages.map(serverMessageToStore),
        collectKnownReferenceLabels(previousMessages)
      )
      useChatStore.getState().setMessages(threadId, messages, data.current_leaf_sequence_id ?? null)
    },
    [client]
  )

  /** SSEストリーミングをバックグラウンドで実行する内部関数 */
  const streamInBackground = useCallback(
    async (
      currentKey: string,
      body: Record<string, unknown>,
      controller: AbortController,
      onThreadConfirmed?: (realThreadId: string) => void,
      // 編集送信時のみ非 null。applyOptimisticEdit で置換する前の枝を保持し、
      // 保存前の失敗（SSE error / HTTP / network）時に置換前へロールバックするために使う。
      // editMessageId は編集モードを開き直す対象（＝編集していたメッセージ）。
      editRollback?: {
        messages: ChatMessage[]
        currentLeafSequenceId: string | null
        editMessageId: string
      } | null
    ) => {
      // 保存前に失敗した場合だけ、編集送信の楽観置換を戻す。
      // data-sequence 受信後はサーバー保存済みなので、後続の週次上限エラー等で戻さない。
      let shouldRollbackEdit = false
      let receivedSequenceMetadata = false
      let saveResultIsKnownUnsaved = false
      try {
        const { response, error } = await client.POST('/v1/chat', {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          body: body as any,
          parseAs: 'stream',
          signal: controller.signal,
        })

        if (!response.ok) {
          saveResultIsKnownUnsaved = response.status >= 400 && response.status < 500
          // weekly_usage_limit_exceeded（quri#1639）のみ理由・リセット時刻を含む文言に
          // する。それ以外の error_code は既存どおり汎用メッセージのまま（対象を広げない）。
          // openapi-fetch は非 ok 応答のボディを内部で読み切って `error` に積むため
          // （parseAs 指定に関わらず）、response.body を読み直さずここから使う。
          const errorBody = error as components['schemas']['ErrorResponse'] | undefined
          if (errorBody?.error_code === 'weekly_usage_limit_exceeded') {
            const resetTime = formatWeeklyUsageLimitResetTime(
              nextWeeklyUsageLimitResetAt(new Date()),
              useLocaleStore.getState().locale
            )
            throw new Error(t('chat_send_weekly_usage_limit_exceeded', { resetTime }))
          }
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
          let receivedError = false
          let receivedFinish = false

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
                } else if (event.type === 'data-sequence') {
                  receivedSequenceMetadata = true
                  // 今回の往復のsequence metadataを反映し、スレッド詳細を再取得せずに
                  // 送信直後の編集・バージョン切替を可能にする。
                  store.applySequenceMetadata(key, {
                    sequenceId: event.data.sequenceId,
                    parentSequenceId: event.data.parentSequenceId,
                    siblingIndex: event.data.siblingIndex,
                    siblingCount: event.data.siblingCount,
                    siblingSequenceIds: event.data.siblingIds,
                  })
                } else if (event.type === 'start-step') {
                  // 内部 reasoning を出さないモデル向けのフォールバック:
                  // ステップ開始時にまず "考え中..." を表示し、後続の reasoning/tool/text
                  // イベントで上書きされるまで保つ
                  store.setStreamingPhase(key, 'reasoning')
                } else if (event.type === 'reasoning-start') {
                  store.setStreamingPhase(key, 'reasoning')
                } else if (event.type === 'reasoning-delta') {
                  // 思考本文。完了時に traceSteps へ確定するので、送信直後の表示が
                  // スレッド再取得後（trace_steps の thought）と一致する。
                  store.appendReasoningDelta(key, event.id, event.delta)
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
                    shouldRollbackEdit = true
                    continue
                  }
                  store.setStreamingPhase(key, 'generating')
                  store.startAssistantMessage(key, pendingAssistantMessageId)
                } else if (event.type === 'text-delta') {
                  store.appendDelta(key, event.delta)
                } else if (event.type === 'data-figure') {
                  // 図を見直し終えるまでサーバーは本文を止めるので、その間を図の表示にする
                  store.setStreamingPhase(key, event.data.drawing ? 'figure' : 'generating')
                } else if (event.type === 'error') {
                  receivedError = true
                  // エラー時は text-start で追加された空の assistant メッセージを除去
                  store.removeLastEmptyAssistantMessage(key)
                  const message =
                    event.errorCode === 'generation_failed'
                      ? t('chat_stream_generation_error')
                      : event.errorCode === 'usage_limit_exceeded'
                        ? t('chat_stream_usage_limit_exceeded')
                        : event.errorCode === 'weekly_usage_limit_exceeded'
                          ? t('chat_stream_weekly_usage_limit_exceeded', {
                              resetTime: formatWeeklyUsageLimitResetTime(
                                nextWeeklyUsageLimitResetAt(new Date()),
                                useLocaleStore.getState().locale
                              ),
                            })
                          : event.errorCode === 'save_result_unconfirmed'
                            ? t('chat_stream_save_result_unconfirmed')
                            : t('chat_stream_unexpected_error')
                  console.error(`[SSE error] code=${event.errorCode} text=${event.errorText}`)
                  store.setThreadError(key, message)
                  if (event.errorCode === 'save_result_unconfirmed') {
                    store.setVersionStateIsStale(key, true)
                  }
                  shouldRollbackEdit = !receivedSequenceMetadata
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
                    documentId: event.documentId,
                    documentLocale: event.documentLocale,
                  })
                } else if (event.type === 'finish') {
                  receivedFinish = true
                  if (event.reason === 'stop' && !receivedSequenceMetadata) {
                    console.error('[SSE protocol] successful finish received without data-sequence')
                    store.setVersionStateIsStale(key, true)
                    if (!store.threads.get(key)?.error) {
                      store.setThreadError(key, t('chat_stream_save_result_unconfirmed'))
                    }
                  }
                  store.finalizeTraceSteps(key)
                }
              } catch (e) {
                console.error('SSE JSON パース失敗:', e)
              }
            }
          }
          if (!receivedFinish && !controller.signal.aborted) {
            console.error('[SSE protocol] stream ended without finish event')
            if (!receivedError) {
              const store = useChatStore.getState()
              if (!receivedSequenceMetadata) {
                store.setVersionStateIsStale(key, true)
                store.setThreadError(key, t('chat_stream_save_result_unconfirmed'))
              } else {
                store.setThreadError(key, t('chat_stream_unexpected_error'))
              }
            }
            shouldRollbackEdit = !receivedSequenceMetadata
          }
        } finally {
          reader.cancel().catch(() => {})
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          shouldRollbackEdit = !receivedSequenceMetadata
          if (!receivedSequenceMetadata) {
            const store = useChatStore.getState()
            store.setVersionStateIsStale(currentKey, true)
            store.setThreadError(currentKey, t('chat_stream_save_result_unconfirmed'))
          }
        } else {
          const message = err instanceof Error ? err.message : String(err)
          const store = useChatStore.getState()
          if (!receivedSequenceMetadata && !saveResultIsKnownUnsaved) {
            store.setVersionStateIsStale(currentKey, true)
            store.setThreadError(currentKey, t('chat_stream_save_result_unconfirmed'))
          } else {
            store.setThreadError(currentKey, message)
          }
          shouldRollbackEdit = !receivedSequenceMetadata
        }
      } finally {
        useChatStore.getState().discardStreamingTrace(currentKey)
        useChatStore.getState().setThreadStatus(currentKey, 'idle')
        abortRef.current = null

        // スレッド一覧をinvalidate
        await queryClient.invalidateQueries({ queryKey: ['get', '/v1/threads'] })

        // 編集送信が保存前に失敗したら、applyOptimisticEdit による置換を置換前の枝へ戻す。
        // サーバー側では新 sequence が作られないため、戻さないとクライアントだけ編集後に
        // 残る（リロードで元に戻る不整合）。setMessages は error を null に落とすので、
        // 現在のエラー文言を退避して復元後に再設定し、失敗表示を保つ。
        if (editRollback && shouldRollbackEdit) {
          const rollbackError = useChatStore.getState().threads.get(currentKey)?.error ?? null
          useChatStore
            .getState()
            .setMessages(currentKey, editRollback.messages, editRollback.currentLeafSequenceId)
          if (rollbackError) useChatStore.getState().setThreadError(currentKey, rollbackError)
          // 枝を戻すだけでは、applyOptimisticEdit が閉じた編集モードが閉じたままになり、
          // ユーザーが書いた編集文が画面から完全に消えて書き直しになる。編集していた
          // メッセージの編集モードを開き直し、保持している下書きを再表示させる。
          // 復元した枝に対象メッセージが存在してから呼ぶ（setMessages の後）。
          useChatStore.getState().startEditing(currentKey, editRollback.editMessageId)
        }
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
        parent?: components['schemas']['Parent']
        editMessageId?: string
        onThreadConfirmed?: (realThreadId: string) => void
      }
    ): string => {
      const requestToken = generateId()
      const store = useChatStore.getState()

      // ストリーミング中の同一スレッドへの再送信（通常送信・編集とも）は拒否する。
      // 許すと appendDelta が「最後の assistant メッセージ」へ盲目に追記して直前の
      // 楽観メッセージを壊し、abortRef も上書きされ先行ストリームを中断できなくなる。
      if (
        options?.threadId != null &&
        (store.threads.get(options.threadId)?.status === 'streaming' ||
          store.threads.get(options.threadId)?.versionStateIsStale === true)
      ) {
        return requestToken
      }

      // 固定先を特定できない参照（利用不可）は、メッセージ・添付状態・送信ボディのどれにも含めない
      const references = options?.references?.filter(isAttachableReference)

      const userMessage = {
        id: generateId(),
        role: 'user' as const,
        content: text,
        timestamp: Date.now(),
        ...(references != null &&
          references.length > 0 && {
            references,
          }),
      }

      // threadId 指定 → 既存スレッドに送信、未指定 → 新規スレッド作成
      const resolvedThreadId = options?.threadId ?? null
      const isExistingThread = resolvedThreadId !== null && store.threads.has(resolvedThreadId)

      let currentKey: string
      // 編集送信時のみ、置換前の枝をスナップショットしてエラー時のロールバックに使う。
      let editRollback: {
        messages: ChatMessage[]
        currentLeafSequenceId: string | null
        editMessageId: string
      } | null = null

      if (isExistingThread) {
        currentKey = resolvedThreadId!
        if (options?.editMessageId) {
          // applyOptimisticEdit で置換する前の messages / currentLeafSequenceId を保持する。
          // zustand は不変更新で新配列を作るため、旧参照はスナップショットとして安定。
          const editEntry = store.threads.get(currentKey)
          if (editEntry) {
            editRollback = {
              messages: editEntry.messages,
              currentLeafSequenceId: editEntry.currentLeafSequenceId ?? null,
              editMessageId: options.editMessageId,
            }
          }
          store.applyOptimisticEdit(currentKey, options.editMessageId, userMessage)
        } else {
          store.appendMessage(currentKey, userMessage)
        }
      } else {
        currentKey = requestToken
        store.setMessages(currentKey, [userMessage])
        if (options?.scope != null) {
          store.setScope(currentKey, options.scope)
        }
        if (references != null) {
          for (const ref of references) {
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
        ...(options?.parent != null && { parent: options.parent }),
        message: text,
        request_token: requestToken,
        // 既存スレッドにはスコープを送らない（400エラー回避）
        ...(!isExistingThread &&
          options?.scope != null && { scope: serializeScope(options.scope) }),
        ...(references != null &&
          references.length > 0 && {
            references: references.map(serializeReference),
          }),
      }

      // SSE ストリーミングをバックグラウンドで開始（await しない）
      streamInBackground(currentKey, body, controller, options?.onThreadConfirmed, editRollback)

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
        await loadThreadMessages(threadId)
      }
    },
    [loadThreadMessages]
  )

  return {
    error,
    sendMessage,
    stop,
    selectThread,
    isLoading: threadStatus === 'streaming',
  }
}
