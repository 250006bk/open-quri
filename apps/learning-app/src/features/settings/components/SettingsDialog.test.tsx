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

/** パスごとに GET 応答を出し分ける。available-locales の既定は backend 同様コード昇順の en / ja。 */
function mockGets({
  settings,
  available = ['en', 'ja'],
}: {
  settings: string
  available?: string[]
}) {
  mockApiGet.mockImplementation(async (path: string) =>
    path === '/v1/users/me/available-locales'
      ? mockResponse({ locales: available })
      : mockResponse({ display_locale: settings })
  )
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

/** 保存済み ja の dialog を開き、name のラジオに切り替える。PATCH の応答は呼び出し前に mockApiPatch で設定する。 */
async function renderAndSwitch(name: string, available?: string[]) {
  const user = userEvent.setup()
  mockGets({ settings: 'ja', available })
  renderDialog()
  await user.click(await screen.findByRole('radio', { name }))
}

describe('SettingsDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('UI-AC-1: 初期 display_locale が ja のとき日本語ラジオが選択されている', async () => {
    mockGets({ settings: 'ja' })

    renderDialog()

    const jaRadio = await screen.findByRole('radio', { name: '日本語' })
    const enRadio = screen.getByRole('radio', { name: 'English' })
    expect(jaRadio).toBeChecked()
    expect(enRadio).not.toBeChecked()
  })

  it('UI-AC-1: 初期 display_locale が en のとき English ラジオが選択されている', async () => {
    mockGets({ settings: 'en' })

    renderDialog()

    const enRadio = await screen.findByRole('radio', { name: 'English' })
    const jaRadio = screen.getByRole('radio', { name: '日本語' })
    expect(enRadio).toBeChecked()
    expect(jaRadio).not.toBeChecked()
  })

  it.each([
    { name: 'English', locale: 'en', available: undefined },
    { name: 'Français', locale: 'fr', available: ['en', 'fr', 'ja'] },
  ])(
    'UI-AC-2: $name に切り替えると applyLocale("$locale") と display_locale: $locale の PATCH が発火する',
    async ({ name, locale, available }) => {
      mockApiPatch.mockResolvedValue(mockResponse(null, 204))

      await renderAndSwitch(name, available)

      expect(applyLocaleSpy).toHaveBeenCalledWith(locale)
      await waitFor(() => {
        expect(mockApiPatch).toHaveBeenCalledWith(
          '/v1/users/me/settings',
          expect.objectContaining({ body: { display_locale: locale } })
        )
      })
    }
  )

  it('UI-AC-2: 成功時に save_success_toast が表示される', async () => {
    mockApiPatch.mockResolvedValue(mockResponse(null, 204))

    await renderAndSwitch('English')

    await screen.findByText(jaMessages.save_success_toast)
  })

  it('UI-AC-3: 422 で rollback + inline error が表示される', async () => {
    mockApiPatch.mockResolvedValue(mockErrorResponse({ detail: 'unsupported', status: 422 }, 422))

    await renderAndSwitch('English')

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

  it.each([
    {
      title: '503 で rollback + server error banner が表示される',
      mockPatch: () =>
        mockApiPatch.mockResolvedValue(
          mockErrorResponse({ detail: 'state inconsistency', status: 503 }, 503)
        ),
      shown: jaMessages.error_server_title,
      hidden: [jaMessages.error_unsupported_locale],
    },
    {
      title: 'Network エラー (status 不明) で rollback + generic error banner',
      // openapi-fetch が network error を rethrow するパターンを模擬: error は ApiError ではない
      mockPatch: () => mockApiPatch.mockRejectedValue(new TypeError('Failed to fetch')),
      shown: jaMessages.error_generic_title,
      hidden: [jaMessages.error_unsupported_locale, jaMessages.error_server_title],
    },
  ])('UI-AC-3: $title', async ({ mockPatch, shown, hidden }) => {
    mockPatch()

    await renderAndSwitch('English')

    await waitFor(() => {
      expect(applyLocaleSpy).toHaveBeenLastCalledWith('ja')
    })

    await screen.findByText(shown)
    for (const text of hidden) {
      expect(screen.queryByText(text)).toBeNull()
    }
  })

  it('PATCH pending 中は dialog close を抑止し saving indicator を表示する', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    mockGets({ settings: 'ja' })
    // PATCH を resolve させず mutation.isPending を継続させる
    mockApiPatch.mockReturnValue(new Promise<never>(() => {}))

    renderDialog(onOpenChange)

    const enRadio = await screen.findByRole('radio', { name: 'English' })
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

  it('PATCH 失敗 (422) の後は dialog を閉じられる', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    mockGets({ settings: 'ja' })
    mockApiPatch.mockResolvedValue(mockErrorResponse({ detail: 'unsupported', status: 422 }, 422))
    renderDialog(onOpenChange)

    await user.click(await screen.findByRole('radio', { name: 'English' }))
    await screen.findByText(jaMessages.error_unsupported_locale)
    await user.click(screen.getByRole('button', { name: /close/i }))

    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('PATCH 成功後に dialog を閉じて再 open しても、radio は新しい locale を保持する (cache 同期)', async () => {
    const user = userEvent.setup()
    // GET は初回 mount 時 ja。setQueryData で cache が書き戻されれば 2 回目以降は使われない。
    mockGets({ settings: 'ja' })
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
    const enRadio = await screen.findByRole('radio', { name: 'English' })
    await user.click(enRadio)
    await screen.findByText(jaMessages.save_success_toast)

    // 2. close
    const closeButton = screen.getByRole('button', { name: /close/i })
    await user.click(closeButton)
    await waitFor(() => {
      expect(screen.queryByRole('radio', { name: 'English' })).toBeNull()
    })

    // 3. reopen
    await user.click(screen.getByRole('button', { name: 'harness-reopen' }))

    // 4. radio は en が選択されている (cache が ja のままなら ja が selected になる)
    const reopenedEnRadio = await screen.findByRole('radio', { name: 'English' })
    const reopenedJaRadio = screen.getByRole('radio', { name: '日本語' })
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
    mockGets({ settings: 'ja' })
    mockApiPatch.mockResolvedValue(mockResponse(null, 204))

    const { queryClient } = renderDialog()
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')

    const enRadio = await screen.findByRole('radio', { name: 'English' })
    await user.click(enRadio)
    await screen.findByText(jaMessages.save_success_toast)

    // onSuccess (PATCH 204 コミット後) で 1 度だけ invalidate が配線される。
    // どの query を弾くか (predicate の仕様) は i18n.test.ts のユニットテストに委譲する。
    expect(invalidateSpy).toHaveBeenCalledTimes(1)
  })

  it('PATCH 失敗 (422) 時は content キャッシュを invalidate しない (commit-only)', async () => {
    const user = userEvent.setup()
    mockGets({ settings: 'ja' })
    mockApiPatch.mockResolvedValue(mockErrorResponse({ detail: 'unsupported', status: 422 }, 422))

    const { queryClient } = renderDialog()
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')

    const enRadio = await screen.findByRole('radio', { name: 'English' })
    await user.click(enRadio)

    // 422 で rollback + inline error
    await screen.findByText(jaMessages.error_unsupported_locale)

    // サーバー locale が変わっていないため content キャッシュは破棄しない
    expect(invalidateSpy).not.toHaveBeenCalled()
  })

  it('GET 失敗時の fallback で retry button を押すと、query cache の error を捨てて再取得する', async () => {
    const user = userEvent.setup()
    // settings の 1 回目: 500、2 回目以降: 200 { display_locale: 'en' }
    let settingsCalls = 0
    mockApiGet.mockImplementation(async (path: string) => {
      if (path === '/v1/users/me/available-locales') return mockResponse({ locales: ['en', 'ja'] })
      settingsCalls += 1
      return settingsCalls === 1
        ? mockErrorResponse({ detail: 'state inconsistency', status: 500 }, 500)
        : mockResponse({ display_locale: 'en' })
    })

    renderDialog()

    // 1 回目の GET 失敗で fallback が出る
    await screen.findByText(jaMessages.error_load_title)
    const retryButton = screen.getByRole('button', { name: jaMessages.error_load_retry })

    await user.click(retryButton)

    // 2 回目の GET 成功で form が描画される (en radio が selected)
    const enRadio = await screen.findByRole('radio', { name: 'English' })
    expect(enRadio).toBeChecked()

    // fallback は消えている
    expect(screen.queryByText(jaMessages.error_load_title)).toBeNull()

    // settings は 2 回取得されている
    expect(settingsCalls).toBe(2)
  })

  describe('available-locales 取得が失敗したとき', () => {
    function mockAvailableLocalesFailure(settings: string) {
      mockApiGet.mockImplementation(async (path: string) =>
        path === '/v1/users/me/available-locales'
          ? mockErrorResponse({ detail: 'error', status: 500 }, 500)
          : mockResponse({ display_locale: settings })
      )
    }

    it('読み込み失敗 fallback を出さず、ja / en の選択肢と通知を表示する', async () => {
      mockAvailableLocalesFailure('ja')

      renderDialog()

      expect(await screen.findByRole('radio', { name: '日本語' })).toBeChecked()
      expect(screen.getByRole('radio', { name: 'English' })).not.toBeChecked()
      expect(
        await screen.findByText(jaMessages.settings_available_locales_load_failed)
      ).toBeInTheDocument()
      expect(screen.queryByText(jaMessages.error_load_title)).toBeNull()
      expect(screen.queryByText('ErrorBoundary')).toBeNull()
    })

    it('ja から en への切替で PATCH が発火する', async () => {
      const user = userEvent.setup()
      mockApiPatch.mockResolvedValue(mockResponse(null, 204))
      mockAvailableLocalesFailure('ja')

      renderDialog()
      await user.click(await screen.findByRole('radio', { name: 'English' }))

      await waitFor(() => {
        expect(mockApiPatch).toHaveBeenCalledWith(
          '/v1/users/me/settings',
          expect.objectContaining({ body: { display_locale: 'en' } })
        )
      })
    })
  })

  it('available-locales が空配列で成功したときは取得失敗の通知を表示しない', async () => {
    mockGets({ settings: 'ja', available: [] })

    renderDialog()

    await screen.findByRole('radio', { name: '日本語' })
    expect(screen.queryByText(jaMessages.settings_available_locales_load_failed)).toBeNull()
  })

  it('保存済みの言語が候補外 (es) でも Español が選択状態で表示される', async () => {
    mockGets({ settings: 'es', available: ['en', 'ja'] })

    renderDialog()

    const esRadio = await screen.findByRole('radio', { name: 'Español' })
    expect(esRadio).toBeChecked()
    expect(screen.getByRole('radio', { name: '日本語' })).not.toBeChecked()
  })
})
