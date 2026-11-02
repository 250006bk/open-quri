import { useState } from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useDirection } from '@radix-ui/react-direction'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { LocaleProvider } from '@/app/LocaleProvider'
import { QuestionCard } from '@/features/quiz'
import type { QuizQuestionItem } from '@/features/quiz'
import { SettingsDialog } from '@/features/settings'
import { useLocaleStore } from '@/stores/localeStore'
import { TestApiProvider } from '@/test/api-test-utils'
import jaMessages from '@/i18n/locales/ja.json'
import QuizAnswerScreen from '../quiz/quiz-answer-screen'
import { ChatScreen } from './chat-screen'

const mockApiGet = vi.fn()
const mockApiPatch = vi.fn()

vi.mock('@/lib/api', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api')>('@/lib/api')
  return {
    ...actual,
    api: {
      GET: (...args: unknown[]) => mockApiGet(...args),
      PATCH: (...args: unknown[]) => mockApiPatch(...args),
    },
  }
})

vi.mock('@/i18n/dictionaries', async () => {
  const actual = await vi.importActual<typeof import('@/i18n/dictionaries')>('@/i18n/dictionaries')
  const modules = Object.fromEntries(
    [...actual.dictionaries].map(([code, dictionary]) => [`./locales/${code}.json`, dictionary])
  )
  const registry = actual.buildDictionaries({
    ...modules,
    './locales/ar.json': { settings_dialog_title: 'إعداد اللغة' },
  })
  return { ...actual, ...registry }
})

function mockResponse(data: unknown, status = 200) {
  return {
    data,
    error: undefined,
    response: new Response(null, {
      status,
      headers: { 'Content-Length': data == null ? '0' : '1' },
    }),
  }
}

function mockErrorResponse() {
  return {
    data: undefined,
    error: { detail: 'unsupported', status: 422 },
    response: new Response(null, { status: 422 }),
  }
}

const quizQuestions: QuizQuestionItem[] = [
  {
    id: 'question-1',
    question_text: 'Question wording belongs to its source locale',
    question_type: 'yes_no',
    topics: [],
  },
]

function DirectionProbe() {
  return <output data-testid="radix-direction">{useDirection()}</output>
}

function PreservationHarness() {
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [chatDraft, setChatDraft] = useState('')
  const [quizDraft, setQuizDraft] = useState('سؤال English (42)')

  return (
    <>
      <DirectionProbe />
      <button type="button" onClick={() => setSettingsOpen(true)}>
        設定を開く
      </button>
      <ChatScreen
        messages={[]}
        inputValue={chatDraft}
        onInputChange={setChatDraft}
        onSubmit={() => {}}
      />
      <QuestionCard
        questionNumber={1}
        questionType="text"
        questionText="Question wording belongs to its source locale"
        selectedAnswers={[]}
        textAnswer={quizDraft}
        onTextChange={setQuizDraft}
        onAnswerChange={() => {}}
      />
      <QuizAnswerScreen
        questions={quizQuestions}
        currentIndex={0}
        questionStartTime={null}
        answeredQuestionIds={[]}
        onRecordAnswer={() => {}}
        onSkipQuestion={() => {}}
        onNextQuestion={() => {}}
        onStartQuestion={() => {}}
        onComplete={() => {}}
      />
      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
    </>
  )
}

describe('設定言語の失敗 rollback と入力状態', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'ja' })
    document.documentElement.lang = ''
    document.documentElement.dir = ''
    mockApiGet.mockReset()
    mockApiPatch.mockReset()
    mockApiGet.mockImplementation((path: string) =>
      path === '/v1/users/me/available-locales'
        ? Promise.resolve(mockResponse({ locales: ['ar', 'en', 'ja'] }))
        : Promise.resolve(mockResponse({ display_locale: 'ja' }))
    )
  })

  it('PATCH failure が RTL UI を元に戻してもチャットと Quiz の draft・選択を保つ', async () => {
    const user = userEvent.setup()
    const mixedChatDraft = 'مرحبا English (42) https://example.com'
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })

    render(
      <QueryClientProvider client={queryClient}>
        <TestApiProvider>
          <LocaleProvider>
            <PreservationHarness />
          </LocaleProvider>
        </TestApiProvider>
      </QueryClientProvider>
    )

    const chatInput = screen.getByPlaceholderText('質問を入力…')
    fireEvent.change(chatInput, { target: { value: mixedChatDraft } })
    fireEvent.change(screen.getByPlaceholderText('回答を入力してください...'), {
      target: { value: 'سؤال English (42)' },
    })
    await user.click(screen.getByRole('button', { name: 'はい' }))
    const answerButton = screen.getByRole('button', { name: '回答' })
    expect(answerButton).not.toBeDisabled()
    await user.click(screen.getByRole('button', { name: '設定を開く' }))
    let rejectPatch!: (response: ReturnType<typeof mockErrorResponse>) => void
    mockApiPatch.mockReturnValue(
      new Promise((resolve) => {
        rejectPatch = resolve
      })
    )
    await user.click(await screen.findByRole('radio', { name: 'العربية' }))

    await waitFor(() => {
      expect(document.documentElement.lang).toBe('ar')
      expect(document.documentElement.dir).toBe('rtl')
      expect(screen.getByTestId('radix-direction')).toHaveTextContent('rtl')
      expect(answerButton).not.toBeDisabled()
    })
    await act(async () => {
      rejectPatch(mockErrorResponse())
    })
    await screen.findByText(jaMessages.error_unsupported_locale)

    await waitFor(() => {
      expect(document.documentElement.lang).toBe('ja')
      expect(document.documentElement.dir).toBe('ltr')
      expect(screen.getByTestId('radix-direction')).toHaveTextContent('ltr')
      expect(answerButton).not.toBeDisabled()
    })
    expect(chatInput).toHaveValue(mixedChatDraft)
    expect(screen.getByDisplayValue('سؤال English (42)')).toBeInTheDocument()
  })
})
