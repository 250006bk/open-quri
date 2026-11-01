import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { TestApiProvider } from '@/test/api-test-utils'
import { useLocaleStore } from '@/stores/localeStore'
import { LocaleProvider } from './LocaleProvider'
import { LocaleBootstrapGate } from './LocaleBootstrapGate'

const mockApiGet = vi.fn()

vi.mock('@/lib/api', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api')>('@/lib/api')
  return {
    ...actual,
    api: { GET: (...args: unknown[]) => mockApiGet(...args) },
  }
})

function mockResponse(data: unknown, status = 200) {
  return {
    data,
    error: undefined,
    response: new Response(null, { status, headers: { 'Content-Length': '1' } }),
  }
}

function renderGate() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <TestApiProvider>
        <LocaleProvider>
          <LocaleBootstrapGate>
            <div>main ui</div>
          </LocaleBootstrapGate>
        </LocaleProvider>
      </TestApiProvider>
    </QueryClientProvider>
  )
}

describe('LocaleBootstrapGate', () => {
  beforeEach(() => {
    mockApiGet.mockReset()
    useLocaleStore.setState({ locale: 'ja' })
    document.documentElement.lang = ''
    document.documentElement.dir = ''
  })

  it('初回 settings GET の完了まで main UI を mount しない', async () => {
    let resolveSettings!: (response: ReturnType<typeof mockResponse>) => void
    mockApiGet.mockReturnValue(
      new Promise((resolve) => {
        resolveSettings = resolve
      })
    )

    renderGate()

    expect(screen.queryByText('main ui')).not.toBeInTheDocument()
    expect(document.documentElement.lang).toBe('ja')

    await act(async () => {
      resolveSettings(mockResponse({ display_locale: 'en' }))
    })

    expect(await screen.findByText('main ui')).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
  })

  it('settings GET 失敗時は en/ltr で main UI を mount する', async () => {
    mockApiGet.mockResolvedValue({
      data: undefined,
      error: { detail: 'failed' },
      response: new Response(null, { status: 500 }),
    })

    renderGate()

    expect(await screen.findByText('main ui')).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
  })
})
