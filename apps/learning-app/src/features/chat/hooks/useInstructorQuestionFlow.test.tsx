import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { type ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TestApiProvider } from '@/test/api-test-utils'
import { t, translate } from '@/i18n/messages'
import { useLocaleStore } from '@/stores/localeStore'
import {
  mergeInstructorQuestionMarkers,
  useInstructorQuestionFlow,
} from './useInstructorQuestionFlow'
import { useChatStore, type InstructorQuestionEntry } from '../stores/chatStore'
import type { ChatMessageItem } from '../types'
import type { ScopeRef } from '../threadContext'

// $api.useQuery は api.GET を経由するため、@/lib/api をモックして制御する
const mockApiGet = vi.fn()

vi.mock('@/lib/api', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api')>('@/lib/api')
  return {
    ...actual,
    api: { GET: (...args: unknown[]) => mockApiGet(...args) },
  }
})

const THREAD_ID = 'thread-1'
const MESSAGE_ID = 'msg-1'
const COURSE_SCOPE: ScopeRef = { type: 'course', courseSlug: 'ml-101', label: 'ML 101' }

function makeEntry(overrides: Partial<InstructorQuestionEntry> = {}): InstructorQuestionEntry {
  return {
    id: 'iq-1',
    status: 'open',
    questionText: '質問',
    answerText: null,
    askedAt: 2000,
    answeredAt: null,
    answerReadAt: null,
    ...overrides,
  }
}

describe('mergeInstructorQuestionMarkers', () => {
  const base: { ts: number; item: ChatMessageItem }[] = [
    { ts: 1000, item: { id: 'm1', role: 'user', content: '質問' } },
    { ts: 3000, item: { id: 'm2', role: 'assistant', content: '回答' } },
  ]

  it('講師への質問が無ければメッセージだけを時系列で返す', () => {
    expect(mergeInstructorQuestionMarkers(base, []).map((m) => m.id)).toEqual(['m1', 'm2'])
  })

  it('送信時刻の位置に「送りました」のステータス行を差し込む', () => {
    const merged = mergeInstructorQuestionMarkers(base, [makeEntry()])

    expect(merged.map((m) => m.id)).toEqual(['m1', 'instructor-question-sent-iq-1', 'm2'])
    expect(merged[1]).toMatchObject({
      role: 'instructor_question_status',
      instructorQuestionStatus: 'sent',
      instructorQuestionId: 'iq-1',
      content: '',
    })
  })

  it('回答済みなら回答時刻の位置に「届きました」の行も出す', () => {
    const merged = mergeInstructorQuestionMarkers(base, [
      makeEntry({ status: 'closed', answerText: '回答', answeredAt: 4000 }),
    ])

    expect(merged.map((m) => m.id)).toEqual([
      'm1',
      'instructor-question-sent-iq-1',
      'm2',
      'instructor-question-answered-iq-1',
    ])
  })
})

let queryClient: QueryClient

function Wrapper({ children }: { children: ReactNode }) {
  return (
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <TestApiProvider>{children}</TestApiProvider>
      </QueryClientProvider>
    </MemoryRouter>
  )
}

type MockOptions = { instructorQuestionEnabled?: boolean; postStatus?: number }

/** コース詳細は api.GET、講師への質問の POST は global fetch を通るため別々にモックする。 */
function mockApi({ instructorQuestionEnabled = true, postStatus = 201 }: MockOptions = {}) {
  mockApiGet.mockImplementation(async () => ({
    data: {
      slug: 'ml-101',
      title: 'ML 101',
      instructor_question_enabled: instructorQuestionEnabled,
      instructor_question_window_days: null,
    },
    error: undefined,
    response: new Response(null, { status: 200, headers: { 'Content-Length': '1' } }),
  }))

  return vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    if (postStatus !== 201) {
      return new Response(JSON.stringify({ detail: 'invalid' }), {
        status: postStatus,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    return new Response(
      JSON.stringify({
        instructor_question: {
          id: 'iq-new',
          status: 'open',
          question_text: '講師への質問',
          answer_text: null,
          asked_at: '2026-08-07T00:00:00Z',
          answered_at: null,
          answer_read_at: null,
        },
      }),
      { status: 201, headers: { 'Content-Type': 'application/json' } }
    )
  })
}

function renderFlow(options: Partial<Parameters<typeof useInstructorQuestionFlow>[0]> = {}) {
  return renderHook(
    () =>
      useInstructorQuestionFlow({
        threadId: THREAD_ID,
        scope: COURSE_SCOPE,
        scopeLabel: 'ML 101',
        ...options,
      }),
    { wrapper: Wrapper }
  )
}

describe('useInstructorQuestionFlow', () => {
  beforeEach(() => {
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    useChatStore.setState({ threads: new Map(), pendingRedirects: new Map() })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('コースが許可していれば送信可能な設定を返す', async () => {
    mockApi()
    const { result } = renderFlow()

    await waitFor(() => expect(result.current.instructorQuestion?.canAskInstructor).toBe(true))
    expect(result.current.instructorQuestion?.disabledReason).toBeUndefined()
    expect(result.current.instructorQuestion?.scopeLabel).toBe('ML 101')
  })

  it('言語を切り替えると disabledReason も切り替わる', () => {
    const key = 'chat_ask_instructor_scope_required'
    useLocaleStore.getState().setLocale('en')

    try {
      const { result } = renderFlow({ scope: null })
      expect(result.current.instructorQuestion?.disabledReason).toBe(translate('en', key))

      act(() => useLocaleStore.getState().setLocale('ja'))

      expect(result.current.instructorQuestion?.disabledReason).toBe(translate('ja', key))
    } finally {
      useLocaleStore.getState().setLocale('ja')
    }
  })

  it('コースが許可していなければボタン自体を出さない', async () => {
    mockApi({ instructorQuestionEnabled: false })
    const { result, rerender } = renderFlow()

    // 取得前も undefined なので、コース詳細が届いた後に検証する
    await waitFor(() => expect(mockApiGet).toHaveBeenCalled())
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    rerender()

    expect(result.current.instructorQuestion).toBeUndefined()
  })

  it('スコープが無いときはボタンを出すが、スコープ選択を促して送信させない', async () => {
    mockApi()
    const { result } = renderFlow({ scope: null })

    expect(result.current.instructorQuestion?.canAskInstructor).toBe(false)
    expect(result.current.instructorQuestion?.disabledReason).toBe(
      t('chat_ask_instructor_scope_required')
    )
  })

  it('回答待ちの質問があるあいだは送信させない', async () => {
    mockApi()
    useChatStore.getState().hydrateThread(THREAD_ID, [], COURSE_SCOPE, [makeEntry()])

    const { result } = renderFlow()

    await waitFor(() =>
      expect(result.current.instructorQuestion?.disabledReason).toBe(
        t('chat_ask_instructor_pending_reason')
      )
    )
    expect(result.current.instructorQuestion?.canAskInstructor).toBe(false)
  })

  it('送信に成功するとストアへ追加し、確認ビューへ切り替える', async () => {
    mockApi()
    // ストアへの楽観追加はスレッドが投入済みのときだけ効くため、ensureStoreThread で投入させる
    const ensureStoreThread = vi.fn(() =>
      useChatStore.getState().hydrateThread(THREAD_ID, [], COURSE_SCOPE, [])
    )
    const { result } = renderFlow({ ensureStoreThread })
    await waitFor(() => expect(result.current.instructorQuestion?.canAskInstructor).toBe(true))

    await act(async () => {
      result.current.instructorQuestion!.onSubmit(MESSAGE_ID, '講師への質問')
    })

    await waitFor(() => expect(result.current.instructorQuestion?.submitted).toBe(true))
    expect(ensureStoreThread).toHaveBeenCalledTimes(1)
    expect(result.current.instructorQuestions.map((q) => q.id)).toEqual(['iq-new'])
    expect(result.current.instructorQuestion?.openForMessageId).toBe(MESSAGE_ID)
  })

  it('422 は入力欄に検証エラーを出し、ストアには追加しない', async () => {
    mockApi({ postStatus: 422 })
    const { result } = renderFlow()
    await waitFor(() => expect(result.current.instructorQuestion?.canAskInstructor).toBe(true))

    await act(async () => {
      result.current.instructorQuestion!.onSubmit(MESSAGE_ID, '講師への質問')
    })

    await waitFor(() =>
      expect(result.current.instructorQuestion?.validationError).toBe(
        t('chat_ask_instructor_validation_error')
      )
    )
    expect(result.current.errorDialogMessage).toBeNull()
    expect(result.current.instructorQuestions).toHaveLength(0)
    expect(result.current.instructorQuestion?.submitted).toBe(false)
  })

  it('送信中に言語を切り替えた後に届いた入力エラーは現在の言語で表示する', async () => {
    useLocaleStore.getState().setLocale('ja')
    const fetchSpy = mockApi()
    let resolveResponse!: (response: Response) => void
    const pendingResponse = new Promise<Response>((resolve) => {
      resolveResponse = resolve
    })
    fetchSpy.mockReturnValue(pendingResponse)

    const { result } = renderFlow()
    await waitFor(() => expect(result.current.instructorQuestion?.canAskInstructor).toBe(true))

    try {
      let submit!: Promise<void>
      await act(async () => {
        submit = result.current.instructorQuestion!.onSubmit(
          MESSAGE_ID,
          '講師への質問'
        ) as unknown as Promise<void>
        await Promise.resolve()
      })

      act(() => useLocaleStore.getState().setLocale('en'))

      await act(async () => {
        resolveResponse(
          new Response(JSON.stringify({ detail: 'invalid' }), {
            status: 422,
            headers: { 'Content-Type': 'application/json' },
          })
        )
        await submit
      })

      expect(result.current.instructorQuestion?.validationError).toBe(
        translate('en', 'chat_ask_instructor_validation_error')
      )
    } finally {
      act(() => useLocaleStore.getState().setLocale('ja'))
    }
  })

  it('サーバーの質問を真実とし、まだ載っていないストアの質問だけを補完する', async () => {
    mockApi()
    useChatStore
      .getState()
      .hydrateThread(THREAD_ID, [], COURSE_SCOPE, [
        makeEntry({ id: 'iq-1', answerText: null }),
        makeEntry({ id: 'iq-2' }),
      ])

    const { result } = renderFlow({
      serverInstructorQuestions: [
        {
          id: 'iq-1',
          status: 'closed',
          question_text: '質問',
          answer_text: '講師の回答',
          asked_at: '2026-08-07T00:00:00Z',
          answered_at: '2026-08-07T01:00:00Z',
          answer_read_at: null,
        },
      ],
    })

    await waitFor(() => expect(result.current.instructorQuestions).toHaveLength(2))
    const [first, second] = result.current.instructorQuestions
    expect(first).toMatchObject({ id: 'iq-1', answerText: '講師の回答', status: 'closed' })
    expect(second.id).toBe('iq-2')
  })

  it('送信先スコープ名の locale を Popover と詳細パネルへ渡す', async () => {
    mockApi()
    useChatStore
      .getState()
      .hydrateThread(THREAD_ID, [], COURSE_SCOPE, [
        makeEntry({ id: 'iq-1', status: 'closed', answerText: '講師の回答', answeredAt: 3000 }),
      ])

    const { result } = renderFlow({
      scopeLabel: 'Quri: مقدمة في النماذج اللغوية',
      scopeLabelLocale: 'ar',
    })

    await waitFor(() => expect(result.current.instructorQuestion?.scopeLabelLocale).toBe('ar'))
    act(() => {
      result.current.instructorQuestionDetail.onOpen('iq-1')
    })
    await waitFor(() =>
      expect(result.current.instructorQuestionDetail.detail?.scopeLabelLocale).toBe('ar')
    )
  })

  it('詳細パネルは URL の instructorQuestion を真実とし、開閉で URL を書き換える', async () => {
    mockApi()
    useChatStore
      .getState()
      .hydrateThread(THREAD_ID, [], COURSE_SCOPE, [
        makeEntry({ id: 'iq-1', status: 'closed', answerText: '講師の回答', answeredAt: 3000 }),
      ])

    const { result } = renderFlow()
    expect(result.current.instructorQuestionDetail.open).toBe(false)

    act(() => {
      result.current.instructorQuestionDetail.onOpen('iq-1')
    })

    await waitFor(() => expect(result.current.instructorQuestionDetail.open).toBe(true))
    expect(result.current.instructorQuestionDetail.detail).toMatchObject({
      id: 'iq-1',
      status: 'answered',
      question: '質問',
      answer: '講師の回答',
      scopeLabel: 'ML 101',
    })

    act(() => {
      result.current.instructorQuestionDetail.onOpenChange(false)
    })

    await waitFor(() => expect(result.current.instructorQuestionDetail.open).toBe(false))
  })
})

describe('useInstructorQuestionFlow 送信のエラー判定', () => {
  beforeEach(() => {
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    useChatStore.setState({ threads: new Map(), pendingRedirects: new Map() })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('409 はダイアログへ表示し、閉じられる', async () => {
    mockApi({ postStatus: 409 })

    const { result } = renderFlow()
    await waitFor(() => expect(result.current.instructorQuestion?.canAskInstructor).toBe(true))

    await act(async () => {
      result.current.instructorQuestion!.onSubmit(MESSAGE_ID, '講師への質問')
    })

    await waitFor(() =>
      expect(result.current.errorDialogMessage).toBe(t('chat_ask_instructor_pending_reason'))
    )
    expect(result.current.instructorQuestion?.validationError).toBeNull()

    act(() => result.current.dismissErrorDialog())
    expect(result.current.errorDialogMessage).toBeNull()
  })

  it('本文が空の 5xx でもダイアログへ表示する', async () => {
    mockApi()
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 500 }))
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const { result } = renderFlow()
    await waitFor(() => expect(result.current.instructorQuestion?.canAskInstructor).toBe(true))

    await act(async () => {
      result.current.instructorQuestion!.onSubmit(MESSAGE_ID, '講師への質問')
    })

    await waitFor(() =>
      expect(result.current.errorDialogMessage).toBe(t('chat_ask_instructor_submit_error'))
    )
    expect(result.current.instructorQuestion?.validationError).toBeNull()
    expect(result.current.instructorQuestion?.submitted).toBe(false)
  })

  it('送信成功後の例外は「送信に失敗しました」に化けさせず、そのまま伝播させる', async () => {
    mockApi()
    const ensureStoreThread = vi.fn(() => {
      throw new Error('ストア投入で失敗')
    })
    const { result } = renderFlow({ ensureStoreThread })
    await waitFor(() => expect(result.current.instructorQuestion?.canAskInstructor).toBe(true))

    // onSubmit の公開型は void だが実体は Promise を返すため、拒否を観測するために受け取る
    const submit = result.current.instructorQuestion!.onSubmit as (
      messageId: string,
      questionText: string
    ) => unknown
    let rejection: unknown = null
    await act(async () => {
      await Promise.resolve(submit(MESSAGE_ID, '講師への質問')).catch((err) => {
        rejection = err
      })
    })

    expect(rejection).toBeInstanceOf(Error)
    expect(result.current.instructorQuestion?.validationError).toBeNull()
    expect(result.current.errorDialogMessage).toBeNull()
    // サーバーには作成済みなので、後続が落ちても入力フォームには戻さない。
    expect(result.current.instructorQuestion?.submitted).toBe(true)
  })
})
