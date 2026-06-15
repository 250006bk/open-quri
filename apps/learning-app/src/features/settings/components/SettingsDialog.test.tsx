import { Suspense, useState } from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ErrorBoundary } from 'react-error-boundary'

import { TestApiProvider } from '@/test/api-test-utils'
import jaMessages from '@/i18n/locales/ja.json'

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

const applyLocaleSpy = vi.fn()

vi.mock('@/lib/i18n', async () => {
  const actual = await vi.importActual<typeof import('@/lib/i18n')>('@/lib/i18n')
  return {
    ...actual,
    applyLocale: (...args: Parameters<typeof actual.applyLocale>) => applyLocaleSpy(...args),
  }
})

import { SettingsDialog } from './SettingsDialog'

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

function mockErrorResponse(errorBody: unknown, status: number) {
  return {
    data: undefined,
    error: errorBody,
    response: new Response(null, { status }),
  }
}

function renderDialog(onOpenChange: (open: boolean) => void = () => {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <TestApiProvider>
        <ErrorBoundary fallback={<div>ErrorBoundary</div>}>
          <Suspense fallback={<div>loading</div>}>
            <SettingsDialog open={true} onOpenChange={onOpenChange} />
          </Suspense>
        </ErrorBoundary>
      </TestApiProvider>
    </QueryClientProvider>
  )
  // invalidateQueries の spy 用に queryClient を露出する。
  return { ...utils, queryClient }
}

describe('SettingsDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('UI-AC-1: 初期 display_locale が ja のとき日本語ラジオが選択されている', async () => {
    mockApiGet.mockResolvedValue(mockResponse({ display_locale: 'ja' }))

    renderDialog()

    const jaRadio = await screen.findByRole('radio', { name: jaMessages.language_ja })
    const enRadio = screen.getByRole('radio', { name: jaMessages.language_en })
    expect(jaRadio).toBeChecked()
    expect(enRadio).not.toBeChecked()
  })

  it('UI-AC-1: 初期 display_locale が en のとき English ラジオが選択されている', async () => {
    mockApiGet.mockResolvedValue(mockResponse({ display_locale: 'en' }))

    renderDialog()

    const enRadio = await screen.findByRole('radio', { name: jaMessages.language_en })
    const jaRadio = screen.getByRole('radio', { name: jaMessages.language_ja })
    expect(enRadio).toBeChecked()
    expect(jaRadio).not.toBeChecked()
  })

  it('UI-AC-2: English に切り替えると applyLocale("en") と PATCH が発火する', async () => {
    const user = userEvent.setup()
    mockApiGet.mockResolvedValue(mockResponse({ display_locale: 'ja' }))
    mockApiPatch.mockResolvedValue(mockResponse(null, 204))

    renderDialog()

    const enRadio = await screen.findByRole('radio', { name: jaMessages.language_en })
    await user.click(enRadio)

    expect(applyLocaleSpy).toHaveBeenCalledWith('en')
    await waitFor(() => {
      expect(mockApiPatch).toHaveBeenCalledWith(
        '/v1/users/me/settings',
        expect.objectContaining({ body: { display_locale: 'en' } })
      )
    })
  })

  it('UI-AC-2: 成功時に save_success_toast が表示される', async () => {
    const user = userEvent.setup()
    mockApiGet.mockResolvedValue(mockResponse({ display_locale: 'ja' }))
    mockApiPatch.mockResolvedValue(mockResponse(null, 204))

    renderDialog()

    const enRadio = await screen.findByRole('radio', { name: jaMessages.language_en })
    await user.click(enRadio)

    await screen.findByText(jaMessages.save_success_toast)
  })

  it('UI-AC-3: 422 で rollback + inline error が表示される', async () => {
    const user = userEvent.setup()
    mockApiGet.mockResolvedValue(mockResponse({ display_locale: 'ja' }))
    mockApiPatch.mockResolvedValue(mockErrorResponse({ detail: 'unsupported', status: 422 }, 422))

    renderDialog()

    const enRadio = await screen.findByRole('radio', { name: jaMessages.language_en })
    await user.click(enRadio)

    // 即時 applyLocale('en') が呼ばれた後、onError で applyLocale('ja') に rollback
    await waitFor(() => {
      expect(applyLocaleSpy).toHaveBeenLastCalledWith('ja')
    })

    // 422 は inline error として表示される
    await screen.findByText(jaMessages.error_unsupported_locale)

    // 503 / generic banner は表示されない
    expect(screen.queryByText(jaMessages.error_server_title)).toBeNull()
    expect(screen.queryByText(jaMessages.error_generic_title)).toBeNull()
  })

  it('UI-AC-3: 503 で rollback + server error banner が表示される', async () => {
    const user = userEvent.setup()
    mockApiGet.mockResolvedValue(mockResponse({ display_locale: 'ja' }))
    mockApiPatch.mockResolvedValue(
      mockErrorResponse({ detail: 'state inconsistency', status: 503 }, 503)
    )

    renderDialog()

    const enRadio = await screen.findByRole('radio', { name: jaMessages.language_en })
    await user.click(enRadio)

    await waitFor(() => {
      expect(applyLocaleSpy).toHaveBeenLastCalledWith('ja')
    })

    await screen.findByText(jaMessages.error_server_title)
    expect(screen.queryByText(jaMessages.error_unsupported_locale)).toBeNull()
  })

  it('UI-AC-3: Network エラー (status 不明) で rollback + generic error banner', async () => {
    const user = userEvent.setup()
    mockApiGet.mockResolvedValue(mockResponse({ display_locale: 'ja' }))
    // openapi-fetch が network error を rethrow するパターンを模擬: error は ApiError ではない
    mockApiPatch.mockRejectedValue(new TypeError('Failed to fetch'))

    renderDialog()

    const enRadio = await screen.findByRole('radio', { name: jaMessages.language_en })
    await user.click(enRadio)

    await waitFor(() => {
      expect(applyLocaleSpy).toHaveBeenLastCalledWith('ja')
    })

    await screen.findByText(jaMessages.error_generic_title)
    expect(screen.queryByText(jaMessages.error_unsupported_locale)).toBeNull()
    expect(screen.queryByText(jaMessages.error_server_title)).toBeNull()
  })

  it('PATCH pending 中は dialog close を抑止し saving indicator を表示する', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    mockApiGet.mockResolvedValue(mockResponse({ display_locale: 'ja' }))
    // PATCH を resolve させず mutation.isPending を継続させる
    mockApiPatch.mockReturnValue(new Promise<never>(() => {}))

    renderDialog(onOpenChange)

    const enRadio = await screen.findByRole('radio', { name: jaMessages.language_en })
    await user.click(enRadio)

    // saving indicator が表示される
    await screen.findByText(jaMessages.saving_indicator)

    // X ボタンクリック (Radix Dialog の close)
    const closeButton = screen.getByRole('button', { name: /close/i })
    await user.click(closeButton)

    // 親の onOpenChange は呼ばれない (Dialog 内部で抑止)
    expect(onOpenChange).not.toHaveBeenCalled()
    // saving indicator は表示されたまま (dialog 閉じてない)
    expect(screen.getByText(jaMessages.saving_indicator)).toBeInTheDocument()
  })

  it('PATCH 成功後に dialog を閉じて再 open しても、radio は新しい locale を保持する (cache 同期)', async () => {
    const user = userEvent.setup()
    // GET は初回 mount 時 ja。setQueryData で cache が書き戻されれば 2 回目以降は使われない。
    mockApiGet.mockResolvedValue(mockResponse({ display_locale: 'ja' }))
    mockApiPatch.mockResolvedValue(mockResponse(null, 204))

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })

    function Harness() {
      const [open, setOpen] = useState(true)
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            harness-reopen
          </button>
          <SettingsDialog open={open} onOpenChange={setOpen} />
        </>
      )
    }

    render(
      <QueryClientProvider client={queryClient}>
        <TestApiProvider>
          <ErrorBoundary fallback={<div>ErrorBoundary</div>}>
            <Suspense fallback={<div>loading</div>}>
              <Harness />
            </Suspense>
          </ErrorBoundary>
        </TestApiProvider>
      </QueryClientProvider>
    )

    // 1. 初回 open で en に切替成功
    const enRadio = await screen.findByRole('radio', { name: jaMessages.language_en })
    await user.click(enRadio)
    await screen.findByText(jaMessages.save_success_toast)

    // 2. close
    const closeButton = screen.getByRole('button', { name: /close/i })
    await user.click(closeButton)
    await waitFor(() => {
      expect(screen.queryByRole('radio', { name: jaMessages.language_en })).toBeNull()
    })

    // 3. reopen
    await user.click(screen.getByRole('button', { name: 'harness-reopen' }))

    // 4. radio は en が選択されている (cache が ja のままなら ja が selected になる)
    const reopenedEnRadio = await screen.findByRole('radio', { name: jaMessages.language_en })
    const reopenedJaRadio = screen.getByRole('radio', { name: jaMessages.language_ja })
    expect(reopenedEnRadio).toBeChecked()
    expect(reopenedJaRadio).not.toBeChecked()
  })

  it('GET /v1/users/me/settings 失敗時は dialog 内 fallback を表示し、外側の ErrorBoundary には伝播しない', async () => {
    mockApiGet.mockResolvedValue(
      mockErrorResponse({ detail: 'state inconsistency', status: 500 }, 500)
    )

    renderDialog()

    // dialog 内部の ErrorBoundary が catch して error_load_title を表示する
    await screen.findByText(jaMessages.error_load_title)
    expect(screen.getByText(jaMessages.error_load_description)).toBeInTheDocument()

    // AppShell 用 ErrorBoundary 相当 (renderDialog の外側) は trigger しない
    expect(screen.queryByText('ErrorBoundary')).toBeNull()
  })

  it('PATCH 成功 (204 コミット後) に invalidate が 1 度だけ配線される (commit-only)', async () => {
    const user = userEvent.setup()
    mockApiGet.mockResolvedValue(mockResponse({ display_locale: 'ja' }))
    mockApiPatch.mockResolvedValue(mockResponse(null, 204))

    const { queryClient } = renderDialog()
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')

    const enRadio = await screen.findByRole('radio', { name: jaMessages.language_en })
    await user.click(enRadio)
    await screen.findByText(jaMessages.save_success_toast)

    // onSuccess (PATCH 204 コミット後) で 1 度だけ invalidate が配線される。
    // どの query を弾くか (predicate の仕様) は i18n.test.ts のユニットテストに委譲する。
    expect(invalidateSpy).toHaveBeenCalledTimes(1)
  })

  it('PATCH 失敗 (422) 時は content キャッシュを invalidate しない (commit-only)', async () => {
    const user = userEvent.setup()
    mockApiGet.mockResolvedValue(mockResponse({ display_locale: 'ja' }))
    mockApiPatch.mockResolvedValue(mockErrorResponse({ detail: 'unsupported', status: 422 }, 422))

    const { queryClient } = renderDialog()
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')

    const enRadio = await screen.findByRole('radio', { name: jaMessages.language_en })
    await user.click(enRadio)

    // 422 で rollback + inline error
    await screen.findByText(jaMessages.error_unsupported_locale)

    // サーバー locale が変わっていないため content キャッシュは破棄しない
    expect(invalidateSpy).not.toHaveBeenCalled()
  })

  it('GET 失敗時の fallback で retry button を押すと、query cache の error を捨てて再取得する', async () => {
    const user = userEvent.setup()
    // 1 回目: 500、2 回目以降: 200 { display_locale: 'en' }
    mockApiGet
      .mockResolvedValueOnce(mockErrorResponse({ detail: 'state inconsistency', status: 500 }, 500))
      .mockResolvedValue(mockResponse({ display_locale: 'en' }))

    renderDialog()

    // 1 回目の GET 失敗で fallback が出る
    await screen.findByText(jaMessages.error_load_title)
    const retryButton = screen.getByRole('button', { name: jaMessages.error_load_retry })

    await user.click(retryButton)

    // 2 回目の GET 成功で form が描画される (en radio が selected)
    const enRadio = await screen.findByRole('radio', { name: jaMessages.language_en })
    expect(enRadio).toBeChecked()

    // fallback は消えている
    expect(screen.queryByText(jaMessages.error_load_title)).toBeNull()

    // mockApiGet は 2 回呼ばれている
    expect(mockApiGet).toHaveBeenCalledTimes(2)
  })
})
