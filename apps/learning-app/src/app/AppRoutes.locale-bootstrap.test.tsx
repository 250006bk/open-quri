import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import { MemoryRouter, Outlet } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { TestApiProvider } from '@/test/api-test-utils'
import { useLocaleStore } from '@/stores/localeStore'
import { LocaleProvider } from './LocaleProvider'
import { LocaleBootstrapGate } from './LocaleBootstrapGate'
import AppRoutes from './routes'

const mockApiGet = vi.fn()

vi.mock('@/lib/api', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api')>('@/lib/api')
  return { ...actual, api: { GET: (...args: unknown[]) => mockApiGet(...args) } }
})

vi.mock('./AppShell', () => ({ default: () => <Outlet /> }))
vi.mock('./QuizEnabledGuard', () => ({ default: () => <Outlet /> }))
vi.mock('@/pages/HomePage', () => ({ default: () => <div>home route</div> }))
vi.mock('@/pages/MaterialPage', () => ({ default: () => <div>material route</div> }))
vi.mock('@/pages/QuizPage', () => ({ default: () => <div>quiz route</div> }))
vi.mock('@/pages/ChatPage', () => ({ default: () => <div>chat route</div> }))
vi.mock('@/pages/ChangelogPage', () => ({ default: () => <div>changelog route</div> }))
vi.mock('@/pages/CoursePage', () => ({ default: () => <div>course route</div> }))
vi.mock('@/pages/LecturePage', () => ({ default: () => <div>lecture route</div> }))
vi.mock('@/pages/QuizResultDetailPage', () => ({ default: () => <div>quiz result route</div> }))

function renderRoute(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <TestApiProvider>
        <LocaleProvider>
          <LocaleBootstrapGate>
            <MemoryRouter initialEntries={[path]}>
              <AppRoutes />
            </MemoryRouter>
          </LocaleBootstrapGate>
        </LocaleProvider>
      </TestApiProvider>
    </QueryClientProvider>
  )
}

describe('AppRoutes locale bootstrap', () => {
  beforeEach(() => {
    mockApiGet.mockReset()
    useLocaleStore.setState({ locale: 'ja' })
  })

  it.each([
    ['/', 'home route'],
    ['/courses/course/materials/material', 'material route'],
    ['/courses/course/lectures/lecture/quiz', 'quiz route'],
  ])('%s の直接 URL でも settings 解決前に route UI を mount しない', async (path, routeText) => {
    let resolveSettings!: (response: {
      data: { display_locale: string }
      error: undefined
      response: Response
    }) => void
    mockApiGet.mockReturnValue(
      new Promise((resolve) => {
        resolveSettings = resolve
      })
    )

    renderRoute(path)

    expect(screen.queryByText(routeText)).not.toBeInTheDocument()
    await act(async () => {
      resolveSettings({
        data: { display_locale: 'en' },
        error: undefined,
        response: new Response(null, { status: 200 }),
      })
    })

    expect(await screen.findByText(routeText)).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('en')
  })
})
