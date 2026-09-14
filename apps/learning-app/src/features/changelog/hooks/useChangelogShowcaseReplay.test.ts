import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { ShowcaseEntry } from '../constants'
import { useShowcaseSeenStore } from '../stores/showcaseSeenStore'
import { useChangelogShowcaseReplay } from './useChangelogShowcaseReplay'

function showcaseEntry(date: string, id: string): ShowcaseEntry {
  return {
    date,
    type: 'feature',
    title: { ja: '更新', en: 'Update' },
    description: { ja: '説明', en: 'Description' },
    categories: [{ ja: '教材', en: 'Materials' }],
    showcase: {
      id,
      steps: [
        {
          image: '/showcase/step-01.webp',
          title: { ja: '見出し', en: 'Title' },
          description: { ja: '説明', en: 'Description' },
        },
      ],
    },
  }
}

const ANNOUNCED = showcaseEntry('2026-08-16', 'announced')
const ARCHIVED = showcaseEntry('2026-07-28', 'archived')

describe('useChangelogShowcaseReplay', () => {
  beforeEach(() => {
    window.localStorage.clear()
    useShowcaseSeenStore.setState({ seenIds: [] })
  })

  it('開いていない間は何も表示しない', () => {
    const { result } = renderHook(() => useChangelogShowcaseReplay())

    expect(result.current.entry).toBeNull()
  })

  it('渡したエントリの紹介を開き、閉じると元に戻る', () => {
    const { result } = renderHook(() => useChangelogShowcaseReplay())

    act(() => result.current.start(ARCHIVED))
    expect(result.current.entry).toBe(ARCHIVED)

    act(() => result.current.end())
    expect(result.current.entry).toBeNull()
  })

  it('開いた告知が既読になる（見たあとにバナーで出てこない）', () => {
    const { result } = renderHook(() => useChangelogShowcaseReplay())

    act(() => result.current.start(ANNOUNCED))

    expect(useShowcaseSeenStore.getState().seenIds).toEqual(['announced'])
  })

  it('過去の告知を開いても、他の告知の既読は変えない', () => {
    useShowcaseSeenStore.setState({ seenIds: ['announced'] })
    const { result } = renderHook(() => useChangelogShowcaseReplay())

    act(() => result.current.start(ARCHIVED))

    expect(useShowcaseSeenStore.getState().seenIds).toEqual(['announced', 'archived'])
  })
})
