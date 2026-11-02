import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useDirection } from '@radix-ui/react-direction'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  mockLocaleApiErrorResponse,
  mockLocaleApiResponse,
  resetLocaleDirectionTestState,
} from '@/test/locale-direction-test-utils'
import { LocaleDirectionTestProviders } from '@/test/locale-direction-test-providers'
import jaMessages from '@/i18n/locales/ja.json'

const { mockApiGet, mockApiPatch } = vi.hoisted(() => ({
  mockApiGet: vi.fn(),
  mockApiPatch: vi.fn(),
}))

vi.mock('@/lib/api', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api')>('@/lib/api')
  const { createLocaleApiMockModule } = await import('@/test/locale-api-module-test-utils')
  return createLocaleApiMockModule(actual, mockApiGet, mockApiPatch)
})

vi.mock('@/i18n/dictionaries', async () => {
  const actual = await vi.importActual<typeof import('@/i18n/dictionaries')>('@/i18n/dictionaries')
  const { createArabicFixtureDictionaryModule } = await import('@/test/dictionary-test-utils')
  return createArabicFixtureDictionaryModule(actual, { settings_dialog_title: 'إعداد اللغة' })
})

import { SettingsDialog } from './SettingsDialog'

function DirectionProbe() {
  return <span data-testid="direction">{useDirection()}</span>
}

function renderDialog() {
  return render(
    <LocaleDirectionTestProviders>
      <DirectionProbe />
      <SettingsDialog open onOpenChange={() => {}} />
    </LocaleDirectionTestProviders>
  )
}

async function expectLocaleDirection(locale: string, direction: 'ltr' | 'rtl', title: string) {
  await waitFor(() => {
    expect(document.documentElement.lang).toBe(locale)
    expect(document.documentElement.dir).toBe(direction)
    expect(screen.getByTestId('direction')).toHaveTextContent(direction)
    expect(screen.getByText(title)).toBeInTheDocument()
  })
}

describe('SettingsDialog locale direction', () => {
  beforeEach(() => {
    resetLocaleDirectionTestState()
    mockApiGet.mockReset()
    mockApiPatch.mockReset()
    mockApiGet.mockImplementation((path: string) =>
      path === '/v1/users/me/available-locales'
        ? Promise.resolve(mockLocaleApiResponse({ locales: ['ar', 'en', 'ja'] }))
        : Promise.resolve(mockLocaleApiResponse({ display_locale: 'ja' }))
    )
  })

  it('ja→ar で html/Radix が RTL になり、PATCH 失敗の rollback で一緒に LTR に戻る', async () => {
    const user = userEvent.setup()
    let rejectPatch!: (response: ReturnType<typeof mockLocaleApiErrorResponse>) => void
    mockApiPatch.mockReturnValue(
      new Promise((resolve) => {
        rejectPatch = resolve
      })
    )

    renderDialog()
    await user.click(await screen.findByRole('radio', { name: 'العربية' }))

    await expectLocaleDirection('ar', 'rtl', 'إعداد اللغة')
    await act(async () => {
      rejectPatch(mockLocaleApiErrorResponse({ detail: 'unsupported', status: 422 }, 422))
    })
    await screen.findByText(jaMessages.error_unsupported_locale)

    await expectLocaleDirection('ja', 'ltr', jaMessages.settings_dialog_title)
    expect(mockApiPatch).toHaveBeenCalledWith(
      '/v1/users/me/settings',
      expect.objectContaining({ body: { display_locale: 'ar' } })
    )
  })

  it('ja→ar→ja の設定切替で UI locale と方向を同期して保存する', async () => {
    const user = userEvent.setup()
    mockApiPatch.mockResolvedValue(mockLocaleApiResponse(null, 204))

    renderDialog()
    await user.click(await screen.findByRole('radio', { name: 'العربية' }))
    await expectLocaleDirection('ar', 'rtl', 'إعداد اللغة')

    await user.click(screen.getByRole('radio', { name: '日本語' }))
    await expectLocaleDirection('ja', 'ltr', jaMessages.settings_dialog_title)
    expect(mockApiPatch).toHaveBeenNthCalledWith(
      1,
      '/v1/users/me/settings',
      expect.objectContaining({ body: { display_locale: 'ar' } })
    )
    expect(mockApiPatch).toHaveBeenNthCalledWith(
      2,
      '/v1/users/me/settings',
      expect.objectContaining({ body: { display_locale: 'ja' } })
    )
  })
})
