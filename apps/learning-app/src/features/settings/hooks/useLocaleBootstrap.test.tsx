import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import { useApi } from '@/lib/api-context'
import { TestApiProvider } from '@/test/api-test-utils'

const mockApiGet = vi.fn()

vi.mock('@/lib/api', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api')>('@/lib/api')
  return {
    ...actual,
    api: {
      GET: (...args: unknown[]) => mockApiGet(...args),
    },
  }
})

const applyLocaleSpy = vi.fn()

vi.mock('@/lib/i18n', async () => {
  const actual = await vi.importActual<typeof import('@/lib/i18n')>('@/lib/i18n')
  return {
    ...actual,
    applyLocale: (...args: Parameters<typeof actual.applyLocale>) => applyLocaleSpy(...args),
  }
})

import { useLocaleBootstrap } from './useLocaleBootstrap'

function mockResponse(data: unknown, status = 200) {
  return {
    data,
    error: undefined,
    response: new Response(null, { status, headers: { 'Content-Length': '1' } }),
  }
}

function Probe() {
  // useLocaleBootstrap と同じ query を subscribe し、fetch 完了を DOM で
  // 観測できるようにする (TanStack Query が同一 key を dedupe するので
  // fetch は 1 回)。
  const $api = useApi()
  const { data } = $api.useQuery('get', '/v1/users/me/settings')
  useLocaleBootstrap()
  return <div data-testid="probe">{data ? 'fetched' : 'pending'}</div>
}

function renderProbe() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <TestApiProvider>
        <Probe />
      </TestApiProvider>
    </QueryClientProvider>
  )
}

describe('useLocaleBootstrap', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('GET /v1/users/me/settings が ja を返したら applyLocale("ja") を呼ぶ', async () => {
    mockApiGet.mockResolvedValue(mockResponse({ display_locale: 'ja' }))

    renderProbe()

    await waitFor(() => {
      expect(applyLocaleSpy).toHaveBeenCalledWith('ja')
    })
  })

  it('GET /v1/users/me/settings が en を返したら applyLocale("en") を呼ぶ', async () => {
    mockApiGet.mockResolvedValue(mockResponse({ display_locale: 'en' }))

    renderProbe()

    await waitFor(() => {
      expect(applyLocaleSpy).toHaveBeenCalledWith('en')
    })
  })

  it('GET /v1/users/me/settings が fr を返したら applyLocale("fr") を呼ぶ', async () => {
    mockApiGet.mockResolvedValue(mockResponse({ display_locale: 'fr' }))

    renderProbe()

    await waitFor(() => {
      expect(applyLocaleSpy).toHaveBeenCalledWith('fr')
    })
  })

  it('応答が不正な形式の locale なら applyLocale を呼ばない', async () => {
    mockApiGet.mockResolvedValue(mockResponse({ display_locale: 'fr-FR' }))

    renderProbe()

    // fetch 完了 → re-render → useEffect commit までを DOM で観測してから assert
    await screen.findByText('fetched')
    expect(applyLocaleSpy).not.toHaveBeenCalled()
  })
})
