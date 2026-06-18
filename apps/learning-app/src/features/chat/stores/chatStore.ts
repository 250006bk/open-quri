import { create } from 'zustand'
import type { ScopeRef, ContextReference } from '@/features/context'

/** SSE source-document イベントから構築される引用元 */
export interface Citation {
  sourceType: 'material'
  mediaType: string
  title: string
  excerpt: string
  materialId: string
  /**
   * ドキュメント種別。SSE ストリーミング・チャット履歴 API のどちらでも設定される。
   * 旧データ復元時の互換のため optional に残している。
   */
  documentType?: 'file' | 'link'
  /**
   * LinkDocument の外部 URL。`documentType === 'link'` かつ HTTP(S) URL のときのみ非 null。
   * SSE ストリーミング・チャット履歴 API のどちらでも設定される。
   */
  externalUrl?: string | null
  pageNumber?: number
}

/**
 * ツール呼び出しの状態。
 * `'error'` ステータスは現実装では到達しない（search_materials は内部で全例外を
 * 捕捉してフォールバック文字列を返すため `'completed'` に遷移する）。そのため
 * 到達しうる 2 状態のみを型として定義する。
 */
export type ToolStepStatus = 'running' | 'completed'

/** ストリーミング中のツール呼び出しステップ */
export interface ToolStep {
  toolCallId: string
  toolName: string
  status: ToolStepStatus
  input?: Record<string, unknown>
  output?: Record<string, unknown>
}

/** 推論ステップ（DB 復元用） */
export interface ThoughtStep {
  type: 'thought'
  content: string
}

/** ツール呼び出しステップ（DB 復元用） */
export interface ToolCallStep {
  type: 'tool_call'
  toolCallId: string
  toolName: string
  status: ToolStepStatus
  input?: Record<string, unknown>
  output?: Record<string, unknown>
}

/** DB から復元されたトレースステップ（discriminated union） */
export type TraceStepItem = ThoughtStep | ToolCallStep

/** ストリーミング中の処理ステータス */
export type StreamingPhase = 'reasoning' | 'tool' | 'generating' | null

/** チャット画面に渡すストリーミング状態（phase + 進行中ツールステップ） */
export type StreamingState = {
  phase: StreamingPhase
  toolSteps: ToolStep[]
}

/** サーバーの trace_steps をクライアント型にマッピング */
export function mapServerTraceSteps(
  steps: {
    type?: string
    content?: string
    tool_call_id?: string
    tool_name?: string
    input?: Record<string, unknown>
    output?: Record<string, unknown>
  }[]
): TraceStepItem[] {
  return steps.map((s): TraceStepItem => {
    if (s.type === 'thought') {
      return { type: 'thought', content: s.content ?? '' }
    }
    return {
      type: 'tool_call',
      toolCallId: s.tool_call_id ?? '',
      toolName: s.tool_name ?? '',
      status: 'completed',
      input: s.input,
      output: s.output,
    }
  })
}

// crypto.randomUUID() は Secure Context でのみ利用可能なためフォールバック付き
export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  // フォールバック: Math.random ベースの簡易UUID
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

/** 表示用メッセージ型（サーバーメッセージ + ストリーミング中メッセージ共通） */
export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: number
  feedback?: 'good' | 'bad' | null
  bookmarked?: boolean
  citations?: Citation[]
  /** DB から復元されたトレースステップ（スレッド再開時の表示用） */
  traceSteps?: TraceStepItem[]
}

/**
 * 講師への質問。AI チャットとは別チャネルで、タイムラインにはステータス行だけを
 * `askedAt` / `answeredAt` の時系列位置に出し、本体（質問/回答）は別パネルに分離する。
 */
export interface InstructorQuestionEntry {
  id: string
  status: 'open' | 'closed'
  questionText: string
  answerText: string | null
  askedAt: number
  answeredAt: number | null
  /** 受講生が回答を確認した時刻（ms）。未読は null。サイドバーの未読ドット判定に使う。 */
  answerReadAt: number | null
}

/** スレッドごとの状態 */
export interface ThreadEntry {
  status: 'idle' | 'streaming'
  messages: ChatMessage[]
  scope: ScopeRef | null
  references: ContextReference[]
  error: string | null
  /** ストリーミング中の処理フェーズ（idle 時は null） */
  streamingPhase: StreamingPhase
  /** ストリーミング中のツール呼び出しステップ（時系列順） */
  toolSteps: ToolStep[]
  /** 講師への質問（時系列のステータス行と送信可否の導出に使う） */
  instructorQuestions: InstructorQuestionEntry[]
}

interface ChatState {
  // スレッドごとの状態（key = threadId | requestToken）
  threads: Map<string, ThreadEntry>
  setMessages: (key: string, messages: ChatMessage[]) => void
  setThreadStatus: (key: string, status: 'idle' | 'streaming') => void
  confirmThread: (requestToken: string, threadId: string) => void
  appendMessage: (key: string, message: ChatMessage) => void
  /**
   * 空のアシスタントメッセージを追加し、渡された messageId をそのまま採用する。
   *
   * `messageId` は BE の SSE `start` イベントで配信される UUID（= DB の
   * ``messages.external_id``）を渡すこと。これにより assistant メッセージの
   * ローカル ID と DB 上の ID が一致し、ストリーム直後のフィードバック API
   * （``PUT /v1/messages/{id}/feedback``）が 404 にならない。
   *
   * 戻り値は採用された `messageId`（引数と同じ値）。
   */
  startAssistantMessage: (key: string, messageId: string) => string
  appendDelta: (key: string, delta: string) => void
  addCitation: (key: string, citation: Citation) => void
  removeLastEmptyAssistantMessage: (key: string) => void
  /** 指定メッセージのフィードバックを更新する。存在しない場合は no-op。 */
  setMessageFeedback: (key: string, messageId: string, feedback: 'good' | 'bad' | null) => void
  setThreadError: (key: string, error: string | null) => void
  // サーバーデータからストアをhydrate（1回のsetで完結）
  hydrateThread: (
    key: string,
    messages: ChatMessage[],
    scope: ScopeRef | null,
    instructorQuestions?: InstructorQuestionEntry[]
  ) => void
  /** 講師への質問を追加する（送信成功時）。スレッド未登録なら no-op。 */
  addInstructorQuestion: (threadId: string, question: InstructorQuestionEntry) => void
  /**
   * 講師への質問の回答を既読にする（詳細パネルを開いた時）。既読化は単調で、
   * 既に answerReadAt があれば変更しない。スレッド/質問未登録なら no-op。
   */
  markInstructorQuestionRead: (threadId: string, questionId: string, readAt: number) => void

  // requestToken → realThreadId のリダイレクトマップ
  pendingRedirects: Map<string, string>

  // スコープ・参照管理
  setScope: (threadId: string, scope: ScopeRef | null) => void
  addReference: (threadId: string, ref: ContextReference) => void
  removeReference: (threadId: string, refId: string) => void

  // ストリーミングフェーズ・ツールステップ管理
  setStreamingPhase: (key: string, phase: StreamingPhase) => void
  addToolStep: (key: string, step: ToolStep) => void
  updateToolStep: (key: string, toolCallId: string, update: Partial<ToolStep>) => void
  /**
   * ストリーミング完了時に呼び出す。toolSteps を最後の assistant メッセージの
   * traceSteps に確定（追記）し、ストリーミング状態をリセットする。
   * これにより DB から再取得しなくても tool 折りたたみが表示され続ける。
   */
  finalizeToolSteps: (key: string) => void
}

export const useChatStore = create<ChatState>()((set) => ({
  threads: new Map(),
  pendingRedirects: new Map(),
  setMessages: (key: string, messages: ChatMessage[]) => {
    set((state) => {
      const next = new Map(state.threads)
      const existing = state.threads.get(key)
      next.set(key, {
        status: 'idle',
        messages,
        scope: existing?.scope ?? null,
        references: existing?.references ?? [],
        error: null,
        streamingPhase: null,
        toolSteps: [],
        instructorQuestions: existing?.instructorQuestions ?? [],
      })
      return { threads: next }
    })
  },

  setThreadStatus: (key: string, status: 'idle' | 'streaming') => {
    set((state) => {
      const entry = state.threads.get(key)
      if (!entry) return state
      const next = new Map(state.threads)
      next.set(key, { ...entry, status })
      return { threads: next }
    })
  },

  confirmThread: (requestToken: string, threadId: string) => {
    set((state) => {
      const entry = state.threads.get(requestToken)
      if (!entry) return state
      const next = new Map(state.threads)
      next.delete(requestToken)
      next.set(threadId, entry)
      // リダイレクトは requestToken と threadId が異なる場合のみ（既存スレッドでは同一）
      const nextRedirects =
        requestToken !== threadId
          ? new Map(state.pendingRedirects).set(requestToken, threadId)
          : state.pendingRedirects
      return {
        threads: next,
        pendingRedirects: nextRedirects,
      }
    })
  },

  appendMessage: (key: string, message: ChatMessage) => {
    set((state) => {
      const entry = state.threads.get(key)
      const messages = entry?.messages ?? []
      const next = new Map(state.threads)
      next.set(key, {
        status: entry?.status ?? 'idle',
        messages: [...messages, message],
        scope: entry?.scope ?? null,
        references: entry?.references ?? [],
        error: entry?.error ?? null,
        streamingPhase: entry?.streamingPhase ?? null,
        toolSteps: entry?.toolSteps ?? [],
        instructorQuestions: entry?.instructorQuestions ?? [],
      })
      return { threads: next }
    })
  },

  startAssistantMessage: (key: string, messageId: string) => {
    // BE の SSE `start.messageId` をそのまま採用する。generateId は呼ばない。
    set((state) => {
      const entry = state.threads.get(key)
      if (!entry) return state
      const next = new Map(state.threads)
      next.set(key, {
        ...entry,
        messages: [
          ...entry.messages,
          {
            id: messageId,
            role: 'assistant' as const,
            content: '',
            timestamp: Date.now(),
          },
        ],
      })
      return { threads: next }
    })
    return messageId
  },

  appendDelta: (key: string, delta: string) => {
    set((state) => {
      const entry = state.threads.get(key)
      if (!entry || entry.messages.length === 0) return state
      const last = entry.messages[entry.messages.length - 1]
      if (last.role !== 'assistant') return state
      const next = new Map(state.threads)
      next.set(key, {
        ...entry,
        messages: [...entry.messages.slice(0, -1), { ...last, content: last.content + delta }],
      })
      return { threads: next }
    })
  },

  addCitation: (key: string, citation: Citation) => {
    set((state) => {
      const entry = state.threads.get(key)
      if (!entry || entry.messages.length === 0) return state
      const last = entry.messages[entry.messages.length - 1]
      if (last.role !== 'assistant') return state
      const next = new Map(state.threads)
      next.set(key, {
        ...entry,
        messages: [
          ...entry.messages.slice(0, -1),
          { ...last, citations: [...(last.citations ?? []), citation] },
        ],
      })
      return { threads: next }
    })
  },

  removeLastEmptyAssistantMessage: (key: string) => {
    set((state) => {
      const entry = state.threads.get(key)
      if (!entry || entry.messages.length === 0) return state
      const last = entry.messages[entry.messages.length - 1]
      if (last.role !== 'assistant' || last.content !== '') return state
      const next = new Map(state.threads)
      next.set(key, {
        ...entry,
        messages: entry.messages.slice(0, -1),
      })
      return { threads: next }
    })
  },

  setMessageFeedback: (key: string, messageId: string, feedback: 'good' | 'bad' | null) => {
    set((state) => {
      const entry = state.threads.get(key)
      if (!entry) return state
      const index = entry.messages.findIndex((m) => m.id === messageId)
      if (index === -1) return state
      const nextMessages = entry.messages.slice()
      nextMessages[index] = { ...nextMessages[index], feedback }
      const next = new Map(state.threads)
      next.set(key, { ...entry, messages: nextMessages })
      return { threads: next }
    })
  },

  setThreadError: (key: string, error: string | null) => {
    set((state) => {
      const entry = state.threads.get(key)
      if (!entry) return state
      const next = new Map(state.threads)
      next.set(key, { ...entry, error })
      return { threads: next }
    })
  },

  hydrateThread: (
    key: string,
    messages: ChatMessage[],
    scope: ScopeRef | null,
    instructorQuestions: InstructorQuestionEntry[] = []
  ) => {
    set((state) => {
      // 既にストアにあれば何もしない（二重hydrate防止）
      if (state.threads.has(key)) return state
      const next = new Map(state.threads)
      next.set(key, {
        status: 'idle',
        messages,
        scope,
        references: [],
        error: null,
        streamingPhase: null,
        toolSteps: [],
        instructorQuestions,
      })
      return { threads: next }
    })
  },

  addInstructorQuestion: (threadId: string, question: InstructorQuestionEntry) => {
    set((state) => {
      const entry = state.threads.get(threadId)
      if (!entry) return state
      const next = new Map(state.threads)
      next.set(threadId, {
        ...entry,
        instructorQuestions: [...entry.instructorQuestions, question],
      })
      return { threads: next }
    })
  },

  markInstructorQuestionRead: (threadId: string, questionId: string, readAt: number) => {
    set((state) => {
      const entry = state.threads.get(threadId)
      if (!entry) return state
      const index = entry.instructorQuestions.findIndex((q) => q.id === questionId)
      if (index === -1) return state
      const target = entry.instructorQuestions[index]
      // 単調: 既に既読なら最初の既読時刻を保つ
      if (target.answerReadAt !== null) return state
      const nextQuestions = entry.instructorQuestions.slice()
      nextQuestions[index] = { ...target, answerReadAt: readAt }
      const next = new Map(state.threads)
      next.set(threadId, { ...entry, instructorQuestions: nextQuestions })
      return { threads: next }
    })
  },

  setScope: (threadId: string, scope: ScopeRef | null) => {
    set((state) => {
      const entry = state.threads.get(threadId)
      if (!entry) return state
      const next = new Map(state.threads)
      next.set(threadId, { ...entry, scope })
      return { threads: next }
    })
  },

  addReference: (threadId: string, ref: ContextReference) => {
    set((state) => {
      const entry = state.threads.get(threadId)
      if (!entry) return state
      const next = new Map(state.threads)
      next.set(threadId, { ...entry, references: [...entry.references, ref] })
      return { threads: next }
    })
  },

  removeReference: (threadId: string, refId: string) => {
    set((state) => {
      const entry = state.threads.get(threadId)
      if (!entry) return state
      const next = new Map(state.threads)
      next.set(threadId, {
        ...entry,
        references: entry.references.filter((r) => {
          const id = r.type === 'material' ? r.materialId : r.probingResultId
          return id !== refId
        }),
      })
      return { threads: next }
    })
  },

  setStreamingPhase: (key: string, phase: StreamingPhase) => {
    set((state) => {
      const entry = state.threads.get(key)
      if (!entry) return state
      const next = new Map(state.threads)
      next.set(key, { ...entry, streamingPhase: phase })
      return { threads: next }
    })
  },

  addToolStep: (key: string, step: ToolStep) => {
    set((state) => {
      const entry = state.threads.get(key)
      if (!entry) return state
      const next = new Map(state.threads)
      next.set(key, { ...entry, toolSteps: [...entry.toolSteps, step] })
      return { threads: next }
    })
  },

  updateToolStep: (key: string, toolCallId: string, update: Partial<ToolStep>) => {
    set((state) => {
      const entry = state.threads.get(key)
      if (!entry) return state
      const next = new Map(state.threads)
      next.set(key, {
        ...entry,
        toolSteps: entry.toolSteps.map((s) =>
          s.toolCallId === toolCallId ? { ...s, ...update } : s
        ),
      })
      return { threads: next }
    })
  },

  finalizeToolSteps: (key: string) => {
    set((state) => {
      const entry = state.threads.get(key)
      if (!entry) return state
      // toolSteps を ToolCallStep 形式に変換して最後の assistant メッセージに追記
      let messages = entry.messages
      if (entry.toolSteps.length > 0) {
        const lastIdx = entry.messages.length - 1
        const last = lastIdx >= 0 ? entry.messages[lastIdx] : undefined
        if (last && last.role === 'assistant') {
          const newSteps: ToolCallStep[] = entry.toolSteps.map((s) => ({
            type: 'tool_call',
            toolCallId: s.toolCallId,
            toolName: s.toolName,
            status: s.status,
            input: s.input,
            output: s.output,
          }))
          messages = [
            ...entry.messages.slice(0, -1),
            { ...last, traceSteps: [...(last.traceSteps ?? []), ...newSteps] },
          ]
        }
      }
      const next = new Map(state.threads)
      next.set(key, { ...entry, messages, toolSteps: [], streamingPhase: null })
      return { threads: next }
    })
  },
}))
