import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { Suspense } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import HomePage from './HomePage'
import { TestApiProvider } from '@/test/api-test-utils'

const mockApiGet = vi.fn()
const mockTrackEvent = vi.fn()

vi.mock('@/lib/api', () => ({
  api: {
    GET: (...args: unknown[]) => mockApiGet(...args),
  },
}))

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

describe('HomePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockTrackEvent.mockReset()
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/users/me/courses') return Promise.resolve(mockResponse([]))
      return Promise.resolve(mockResponse(null))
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
