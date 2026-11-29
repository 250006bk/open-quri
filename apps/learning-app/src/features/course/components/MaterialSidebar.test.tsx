import { act, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Suspense } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { LocaleProvider } from '@/app/LocaleProvider'
import { useLocaleStore } from '@/stores/localeStore'
import { TestApiProvider } from '@/test/api-test-utils'
import MaterialSidebar from './MaterialSidebar'

const mockApiGet = vi.fn()

vi.mock('@/lib/api', () => ({
  api: {
    GET: (...args: unknown[]) => mockApiGet(...args),
  },
}))

function mockResponse(data: unknown) {
  return {
    data,
    error: undefined,
    response: new Response(null, { status: 200, headers: { 'Content-Length': '1' } }),
  }
}

function mockTitles(
  course: { title: string; title_locale: string },
  lecture: { title: string; title_locale: string }
) {
  mockApiGet.mockImplementation((url: string) => {
    if (url === '/v1/courses/{course_slug}') {
      return Promise.resolve(mockResponse({ slug: 'course', ...course }))
    }
    if (url === '/v1/courses/{course_slug}/lectures') {
      return Promise.resolve(mockResponse([{ slug: 'lecture-01', ...lecture }]))
    }
    return Promise.resolve(mockResponse([]))
  })
}

function renderWithUiLocale(uiLocale: string) {
  act(() => useLocaleStore.setState({ locale: uiLocale }))
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <TestApiProvider>
        <MemoryRouter>
          <LocaleProvider>
            <Suspense fallback={null}>
              <MaterialSidebar courseSlug="course" activeMaterialId="material" open />
            </Suspense>
          </LocaleProvider>
        </MemoryRouter>
      </TestApiProvider>
    </QueryClientProvider>
  )
}

describe('MaterialSidebar のコース名・講義名の言語', () => {
  beforeEach(() => {
    mockApiGet.mockReset()
  })

  afterEach(() => {
    act(() => useLocaleStore.setState({ locale: 'ja' }))
    document.documentElement.lang = ''
    document.documentElement.dir = ''
  })

  it('英語 UI でもアラビア語のコース名・講義名を ar / RTL で表示する', async () => {
    mockTitles(
      { title: 'Quri: مقدمة في النماذج اللغوية', title_locale: 'ar' },
      { title: '2026: أساسيات النماذج اللغوية', title_locale: 'ar' }
    )
    renderWithUiLocale('en')

    // インライン表示とオーバーレイ表示の両方に同じタイトルが描画される
    const titles = [
      ...(await screen.findAllByText('Quri: مقدمة في النماذج اللغوية')),
      ...(await screen.findAllByText('2026: أساسيات النماذج اللغوية')),
    ]
    expect(document.documentElement.dir).toBe('ltr')
    for (const title of titles) {
      expect(title).toHaveAttribute('lang', 'ar')
      expect(title).toHaveAttribute('dir', 'rtl')
    }
  })

  it('アラビア語 UI で英語へフォールバックしたコース名・講義名を en / LTR で表示する', async () => {
    mockTitles(
      { title: 'Intro to LLMs', title_locale: 'en' },
      { title: 'Lecture 1: Language model basics', title_locale: 'en' }
    )
    renderWithUiLocale('ar')

    const titles = [
      ...(await screen.findAllByText('Intro to LLMs')),
      ...(await screen.findAllByText('Lecture 1: Language model basics')),
    ]
    expect(document.documentElement.dir).toBe('rtl')
    for (const title of titles) {
      expect(title).toHaveAttribute('lang', 'en')
      expect(title).toHaveAttribute('dir', 'ltr')
    }
  })
})
