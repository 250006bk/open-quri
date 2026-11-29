import type { ReactNode } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { CHANGELOG_PATH, CHANGELOG_VERSION } from '../constants'
import { useChangelogSeenStore } from '../stores/changelogSeenStore'
import { useChangelogLink } from './useChangelogLink'

function at(path: string) {
  return ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>
  )
}

describe('useChangelogLink', () => {
  afterEach(() => {
    useChangelogSeenStore.setState({ seenVersion: null })
  })

  it('まだ見ていない更新があれば、変更履歴の外では未読として知らせる', () => {
    useChangelogSeenStore.setState({ seenVersion: null })
    const { result } = renderHook(() => useChangelogLink(), { wrapper: at('/') })

    expect(result.current.activeChangelog).toBe(false)
    expect(result.current.hasUnreadChangelogNotification).toBe(true)
  })

  it('変更履歴を開いているときは、開いていることを知らせ、未読にはしない', () => {
    useChangelogSeenStore.setState({ seenVersion: null })
    const { result } = renderHook(() => useChangelogLink(), { wrapper: at(CHANGELOG_PATH) })

    expect(result.current.activeChangelog).toBe(true)
    expect(result.current.hasUnreadChangelogNotification).toBe(false)
  })

  it('最新の更新を見たあとは未読にしない', () => {
    useChangelogSeenStore.setState({ seenVersion: CHANGELOG_VERSION })
    const { result } = renderHook(() => useChangelogLink(), { wrapper: at('/') })

    expect(result.current.hasUnreadChangelogNotification).toBe(false)
  })

  it('開く操作で変更履歴へ移る', () => {
    const { result } = renderHook(() => ({ link: useChangelogLink(), location: useLocation() }), {
      wrapper: at('/'),
    })

    act(() => result.current.link.onChangelogClick())

    expect(result.current.location.pathname).toBe(CHANGELOG_PATH)
  })
})
