import { act, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  mockLocaleApiErrorResponse,
  mockLocaleApiResponse,
  resetLocaleDirectionTestState,
} from '@/test/locale-direction-test-utils'
import { LocaleDirectionTestProviders } from '@/test/locale-direction-test-providers'
import { LocaleBootstrapGate } from './LocaleBootstrapGate'

const mockApiGet = vi.fn()

vi.mock('@/lib/api', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api')>('@/lib/api')
  return {
    ...actual,
    api: { GET: (...args: unknown[]) => mockApiGet(...args) },
  }
})

function renderGate() {
  return render(
    <LocaleDirectionTestProviders>
      <LocaleBootstrapGate>
        <div>main ui</div>
      </LocaleBootstrapGate>
    </LocaleDirectionTestProviders>
  )
}

describe('LocaleBootstrapGate', () => {
  beforeEach(() => {
    mockApiGet.mockReset()
    resetLocaleDirectionTestState()
  })

  it('初回 settings GET の完了まで main UI を mount しない', async () => {
    let resolveSettings!: (response: ReturnType<typeof mockLocaleApiResponse>) => void
    mockApiGet.mockReturnValue(
      new Promise((resolve) => {
        resolveSettings = resolve
      })
    )

    renderGate()

    expect(screen.queryByText('main ui')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('ja')

    await act(async () => {
      resolveSettings(mockLocaleApiResponse({ display_locale: 'en' }))
    })

    expect(await screen.findByText('main ui')).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
  })

  it('settings GET 失敗時は en/ltr で main UI を mount する', async () => {
    mockApiGet.mockResolvedValue(mockLocaleApiErrorResponse({ detail: 'failed' }, 500))

    renderGate()

    expect(await screen.findByText('main ui')).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
  })
})
