import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import { TestApiProvider } from '@/test/api-test-utils'
import { mockLocaleApiErrorResponse } from '@/test/locale-direction-test-utils'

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
  const ready = useLocaleBootstrap()
  return <div data-testid="probe">{ready ? 'ready' : 'pending'}</div>
}

function renderProbe() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const view = render(
    <QueryClientProvider client={queryClient}>
      <TestApiProvider>
        <Probe />
      </TestApiProvider>
    </QueryClientProvider>
  )
  return { ...view, queryClient }
}

describe('useLocaleBootstrap', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it.each(['ja', 'en', 'fr'])(
    'GET /v1/users/me/settings が %s を返したら applyLocale にその値を渡す',
    async (locale) => {
      mockApiGet.mockResolvedValue(mockResponse({ display_locale: locale }))

      renderProbe()

      await waitFor(() => {
        expect(applyLocaleSpy).toHaveBeenCalledWith(locale)
      })
      expect(await screen.findByText('ready')).toBeInTheDocument()
    }
  )

  it('応答が不正な locale なら en を適用して gate を解除する', async () => {
    mockApiGet.mockResolvedValue(mockResponse({ display_locale: 'fr-FR' }))

    renderProbe()

    // fetch 完了 → re-render → useEffect commit までを DOM で観測してから assert
    await screen.findByText('ready')
    expect(applyLocaleSpy).toHaveBeenCalledWith('en')
  })

  it('初回 GET 失敗後の再取得が成功したら DB の locale を適用する', async () => {
    let calls = 0
    mockApiGet.mockImplementation(async () => {
      calls += 1
      return calls === 1
        ? mockLocaleApiErrorResponse({ detail: 'failed' }, 500)
        : mockResponse({ display_locale: 'fr' })
    })

    const { queryClient } = renderProbe()

    expect(await screen.findByText('ready')).toBeInTheDocument()
    expect(applyLocaleSpy).toHaveBeenNthCalledWith(1, 'en')

    await queryClient.refetchQueries({ queryKey: ['get', '/v1/users/me/settings'] })

    await waitFor(() => {
      expect(applyLocaleSpy).toHaveBeenLastCalledWith('fr')
    })
    expect(applyLocaleSpy).toHaveBeenCalledTimes(2)
  })

  it('ready 後の背景 refetch は locale を上書きしない', async () => {
    let calls = 0
    mockApiGet.mockImplementation(async () => {
      calls += 1
      return mockResponse({ display_locale: calls === 1 ? 'ja' : 'en' })
    })
    const { queryClient } = renderProbe()

    await screen.findByText('ready')
    await queryClient.refetchQueries({ queryKey: ['get', '/v1/users/me/settings'] })

    expect(applyLocaleSpy).toHaveBeenCalledTimes(1)
    expect(applyLocaleSpy).toHaveBeenLastCalledWith('ja')
  })
})
