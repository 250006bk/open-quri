import { act, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Suspense } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { LocaleProvider } from '@/app/LocaleProvider'
import { useLocaleStore } from '@/stores/localeStore'
import { TestApiProvider } from '@/test/api-test-utils'
import {
  mockLocaleApiResponse,
  resetLocaleDirectionTestState,
} from '@/test/locale-direction-test-utils'
import MaterialSidebar from './MaterialSidebar'

const mockApiGet = vi.fn()

vi.mock('@/lib/api', () => ({
  api: {
    GET: (...args: unknown[]) => mockApiGet(...args),
  },
}))

describe('MaterialSidebar のコース名・講義名の言語', () => {
  afterEach(() => {
    mockApiGet.mockReset()
    act(() => resetLocaleDirectionTestState())
  })

  it.each([
    {
      ui: 'en',
      uiDir: 'ltr',
      course: 'Quri: مقدمة في النماذج اللغوية',
      lecture: '2026: أساسيات النماذج اللغوية',
      lang: 'ar',
      dir: 'rtl',
    },
    {
      ui: 'ar',
      uiDir: 'rtl',
      course: 'Intro to LLMs',
      lecture: 'Lecture 1: Language model basics',
      lang: 'en',
      dir: 'ltr',
    },
  ])(
    '$ui UI でコース名・講義名 $lang を $dir で表示する',
    async ({ ui, uiDir, course, lecture, lang, dir }) => {
      mockApiGet.mockImplementation((url: string) => {
        if (url === '/v1/courses/{course_slug}') {
          return Promise.resolve(
            mockLocaleApiResponse({ slug: 'course', title: course, title_locale: lang })
          )
        }
        if (url === '/v1/courses/{course_slug}/lectures') {
          return Promise.resolve(
            mockLocaleApiResponse([{ slug: 'lecture-01', title: lecture, title_locale: lang }])
          )
        }
        return Promise.resolve(mockLocaleApiResponse([]))
      })
      act(() => useLocaleStore.setState({ locale: ui }))
      render(
        <QueryClientProvider
          client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
        >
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

      // インライン表示とオーバーレイ表示の両方に同じタイトルが描画される
      const titles = [
        ...(await screen.findAllByText(course)),
        ...(await screen.findAllByText(lecture)),
      ]
      expect(document.documentElement.dir).toBe(uiDir)
      for (const title of titles) {
        expect(title).toHaveAttribute('lang', lang)
        expect(title).toHaveAttribute('dir', dir)
      }
    }
  )
})
