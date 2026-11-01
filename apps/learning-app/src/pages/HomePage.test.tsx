import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { Suspense } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import HomePage from './HomePage'
import { TestApiProvider } from '@/test/api-test-utils'
import { applyLocale } from '@/lib/i18n'
import { LocaleProvider } from '@/app/LocaleProvider'
import { SettingsDialog } from '@/features/settings/components/SettingsDialog'

const mockApiGet = vi.fn()
const mockApiPatch = vi.fn()
const mockTrackEvent = vi.fn()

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
    './locales/ar.json': { home_title: 'الرئيسية' },
  })
  return { ...actual, ...registry }
})

vi.mock('@/lib/analytics', () => ({
  trackEvent: (...args: unknown[]) => mockTrackEvent(...args),
}))

vi.mock('@/features/chat/hooks/useChatStream', () => ({
  useChatStream: () => ({
    sendMessage: vi.fn().mockReturnValue('mock-token'),
    stop: vi.fn(),
    status: 'idle',
    isLoading: false,
    error: null,
  }),
}))

function mockResponse(data: unknown, status = 200) {
  return {
    data,
    error: undefined,
    response: new Response(null, { status, headers: { 'Content-Length': '1' } }),
  }
}

function mockErrorResponse(error: unknown, status: number) {
  return { data: undefined, error, response: new Response(null, { status }) }
}

function renderHomePage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const tree = () => (
    <QueryClientProvider client={queryClient}>
      <TestApiProvider>
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route
              path="/"
              element={
                <Suspense fallback={null}>
                  <HomePage />
                </Suspense>
              }
            />
          </Routes>
        </MemoryRouter>
      </TestApiProvider>
    </QueryClientProvider>
  )
  const result = render(tree())
  // 同じキャッシュのまま再描画する（API のコース情報は変わらない）
  return { ...result, rerenderWithSameData: () => result.rerender(tree()) }
}

function renderHomePageWithSettings() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <TestApiProvider>
        <LocaleProvider>
          <MemoryRouter initialEntries={['/']}>
            <Routes>
              <Route
                path="/"
                element={
                  <Suspense fallback={null}>
                    <HomePage />
                  </Suspense>
                }
              />
            </Routes>
            <SettingsDialogHarness />
          </MemoryRouter>
        </LocaleProvider>
      </TestApiProvider>
    </QueryClientProvider>
  )
}

function SettingsDialogHarness() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}>設定を開く</button>
      <SettingsDialog open={open} onOpenChange={setOpen} />
    </>
  )
}

describe('HomePage', () => {
  beforeEach(() => {
    applyLocale('ja')
    vi.clearAllMocks()
    mockTrackEvent.mockReset()
    mockApiPatch.mockReset()
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/users/me/courses') return Promise.resolve(mockResponse([]))
      if (url === '/v1/users/me/available-locales') {
        return Promise.resolve(mockResponse({ locales: ['ar', 'en', 'ja'] }))
      }
      if (url === '/v1/users/me/settings')
        return Promise.resolve(mockResponse({ display_locale: 'ja' }))
      return Promise.resolve(mockResponse(null))
    })
  })

  it('locale 切替後も未送信の質問を保持する', async () => {
    renderHomePage()
    const textarea = await screen.findByRole('textbox')
    fireEvent.change(textarea, { target: { value: '未送信の質問' } })

    act(() => applyLocale('en'))

    expect(screen.getByRole('textbox')).toHaveValue('未送信の質問')
    expect(screen.getByRole('textbox')).toHaveAttribute('placeholder', 'Type your question...')
  })

  it('設定 PATCH 失敗の rollback 中も未送信の質問を保持する', async () => {
    const user = userEvent.setup()
    let rejectPatch!: (response: ReturnType<typeof mockErrorResponse>) => void
    mockApiPatch.mockReturnValue(
      new Promise((resolve) => {
        rejectPatch = resolve
      })
    )

    renderHomePageWithSettings()
    const textarea = await screen.findByRole('textbox')
    fireEvent.change(textarea, { target: { value: '未送信の質問を保持する' } })
    await user.click(screen.getByRole('button', { name: '設定を開く' }))
    await user.click(await screen.findByRole('radio', { name: 'العربية' }))

    await waitFor(() => {
      expect(document.documentElement.lang).toBe('ar')
      expect(document.documentElement.dir).toBe('rtl')
      expect(document.querySelector('textarea')).toHaveValue('未送信の質問を保持する')
    })
    await act(async () => {
      rejectPatch(mockErrorResponse({ detail: 'unsupported' }, 422))
    })

    await waitFor(() => {
      expect(document.documentElement.lang).toBe('ja')
      expect(document.documentElement.dir).toBe('ltr')
      expect(document.querySelector('textarea')).toHaveValue('未送信の質問を保持する')
    })
  })

  describe('アナリティクス: chat_message_send', () => {
    it('ホームからのチャット送信時に画面名つきの chat_message_send (新規スレッド) を送信する', async () => {
      renderHomePage()

      await waitFor(() => {
        expect(screen.getByRole('textbox')).toBeInTheDocument()
      })

      const textarea = screen.getByRole('textbox')
      fireEvent.change(textarea, { target: { value: 'こんにちは' } })
      fireEvent.click(screen.getByRole('button', { name: /送信/ }))

      const callArgs = mockTrackEvent.mock.calls.find(([name]) => name === 'chat_message_send')
      expect(callArgs).toBeDefined()
      expect(callArgs![1]).toEqual({
        screen_name: 'home',
        thread_kind: 'new',
        thread_correlation_id: 'mock-token',
        scope_type: 'none',
        attached_material_count: 0,
        message_length: 5,
      })
    })

    it('chat_message_send には thread_id が含まれない (新規スレッドは thread_correlation_id のみ)', async () => {
      renderHomePage()

      await waitFor(() => {
        expect(screen.getByRole('textbox')).toBeInTheDocument()
      })

      const textarea = screen.getByRole('textbox')
      fireEvent.change(textarea, { target: { value: 'テスト' } })
      fireEvent.click(screen.getByRole('button', { name: /送信/ }))

      const callArgs = mockTrackEvent.mock.calls.find(([name]) => name === 'chat_message_send')
      const params = callArgs![1] as Record<string, unknown>
      expect(Object.keys(params)).not.toContain('thread_id')
      expect(Object.keys(params)).not.toContain('course_slug')
      expect(Object.keys(params)).not.toContain('lecture_slug')
    })
  })

  describe('提供終了したコース', () => {
    const lectures = [{ slug: 'lecture-01', title: '第1回', scheduled_at: null }]

    it('closes_at が過去のコースだけを折りたたみ領域に入れる', async () => {
      mockApiGet.mockImplementation((url: string) => {
        if (url === '/v1/users/me/courses')
          return Promise.resolve(
            mockResponse([
              { slug: 'active', title: '継続中コース', closes_at: null, lectures },
              {
                slug: 'future',
                title: '終了予定のコース',
                closes_at: '2999-01-01T00:00:00Z',
                lectures,
              },
              { slug: 'closed', title: '終了コース', closes_at: '2020-01-01T00:00:00Z', lectures },
            ])
          )
        return Promise.resolve(mockResponse(null))
      })

      renderHomePage()

      expect(await screen.findByRole('button', { name: /継続中コース/ })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /終了予定のコース/ })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /終了コース/ })).toBeNull()

      fireEvent.click(screen.getByRole('button', { name: /提供終了したコース/ }))
      expect(screen.getByRole('button', { name: /終了コース/ })).toBeInTheDocument()
    })

    it('API のコース情報が変わらなくても、再描画時に現在時刻で終了を再判定する', async () => {
      vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-06-01T00:00:00Z') })
      try {
        mockApiGet.mockImplementation((url: string) => {
          if (url === '/v1/users/me/courses')
            return Promise.resolve(
              mockResponse([
                {
                  slug: 'soon',
                  title: 'まもなく終了',
                  closes_at: '2026-06-01T01:00:00Z',
                  lectures,
                },
              ])
            )
          return Promise.resolve(mockResponse(null))
        })
        const { rerenderWithSameData } = renderHomePage()
        expect(await screen.findByRole('button', { name: /まもなく終了/ })).toBeInTheDocument()

        vi.setSystemTime(new Date('2026-06-01T02:00:00Z'))
        rerenderWithSameData()

        expect(screen.queryByText('受講中のコース')).toBeNull()
        expect(screen.getByRole('button', { name: /提供終了したコース/ })).toBeInTheDocument()
      } finally {
        vi.useRealTimers()
      }
    })
  })
})
