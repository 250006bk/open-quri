import type { ReactNode } from 'react'
import { act, renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useLocaleStore } from '@/stores/localeStore'
import { useThemeStore } from '@/stores/themeStore'
import { TestApiProvider } from '@/test/api-test-utils'
import type { DisplayChange, DisplaySettings } from './desktop-bridge'
import { useServeDisplaySettings } from './useServeDisplaySettings'

// 言語の設定の API の応答。available と saved をテストごとに変える
let available: () => Response
let saved: () => Response
const savedBodies: unknown[] = []

type Handle = (change: DisplayChange | null) => Promise<DisplaySettings>

function setup() {
  let handle: Handle | undefined
  const themeChanged = vi.fn(async () => undefined)
  const stop = vi.fn()
  window.quriDesktop = {
    openSettings: vi.fn(),
    themeChanged,
    serveDisplaySettings: (registered) => {
      handle = registered
      return stop
    },
  }
  const queryClient = new QueryClient()
  const { unmount } = renderHook(() => useServeDisplaySettings(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <TestApiProvider>{children}</TestApiProvider>
      </QueryClientProvider>
    ),
  })
  const request = async (change: DisplayChange | null) => {
    let result: DisplaySettings | undefined
    await act(async () => void (result = await handle?.(change)))
    return result
  }
  return { request, themeChanged, stop, unmount, queryClient }
}

beforeEach(() => {
  available = () => Response.json({ locales: ['fr'] })
  saved = () => new Response(null, { status: 204 })
  savedBodies.length = 0
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const request = input as Request
    if (request.url.endsWith('/v1/users/me/available-locales')) return available()
    savedBodies.push(await request.json())
    return saved()
  })
  useLocaleStore.setState({ locale: 'ja' })
  useThemeStore.getState().setTheme('light')
})

afterEach(() => {
  delete window.quriDesktop
  vi.restoreAllMocks()
  act(() => {
    useLocaleStore.setState({ locale: 'ja' })
    useThemeStore.getState().setTheme('light')
  })
})

describe('useServeDisplaySettings', () => {
  it('今の言語と外観、選べる言語を返す', async () => {
    const { request } = setup()

    const settings = await request(null)

    expect(settings).toMatchObject({ theme: 'light', locale: 'ja' })
    expect(settings?.locales).toContainEqual({ code: 'fr', label: 'Français' })
  })

  it('外観を変えると、この画面を変えて、設定画面にも同じ外観を知らせる', async () => {
    const { request, themeChanged } = setup()
    expect(themeChanged).toHaveBeenLastCalledWith('light')

    const settings = await request({ kind: 'theme', theme: 'dark' })

    expect(settings?.theme).toBe('dark')
    expect(useThemeStore.getState().theme).toBe('dark')
    expect(themeChanged).toHaveBeenLastCalledWith('dark')
  })

  it('言語を変えると、保存してから、この画面の言語を変える', async () => {
    const { request, queryClient } = setup()

    const settings = await request({ kind: 'locale', locale: 'en' })

    expect(savedBodies).toEqual([{ display_locale: 'en' }])
    expect(settings?.locale).toBe('en')
    expect(useLocaleStore.getState().locale).toBe('en')
    expect(queryClient.getQueryData(['get', '/v1/users/me/settings'])).toEqual({
      display_locale: 'en',
    })
  })

  it('言語を保存できなければ失敗を返し、この画面の言語を変えない', async () => {
    saved = () => Response.json({ detail: 'error' }, { status: 500 })
    const { request } = setup()

    await expect(request({ kind: 'locale', locale: 'en' })).rejects.toThrow()

    expect(useLocaleStore.getState().locale).toBe('ja')
  })

  it('選べる言語を読めなくても、辞書のある言語を返す', async () => {
    available = () => {
      throw new TypeError('offline')
    }
    const { request } = setup()

    expect((await request(null))?.locales.map(({ code }) => code)).toEqual(
      expect.arrayContaining(['ja', 'en'])
    )
  })

  it('画面を離れたら、頼みを受けるのをやめる', () => {
    const { stop, unmount } = setup()

    unmount()

    expect(stop).toHaveBeenCalledOnce()
  })
})
