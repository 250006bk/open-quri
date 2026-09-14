import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ShowcaseEntry } from '../constants'
import { useShowcaseSeenStore } from '../stores/showcaseSeenStore'
import { useUpdateShowcase } from './useUpdateShowcase'

const entriesRef = vi.hoisted(() => ({ current: [] as ShowcaseEntry[] }))

vi.mock('../constants', () => ({
  SHOWCASE_WINDOW_DAYS: 14,
  get SHOWCASE_ENTRIES() {
    return entriesRef.current
  },
}))

const PUBLISHED = '2026-08-16'
const SHOWCASE_ID = 'test-showcase'

function showcaseEntry(date: string, id: string): ShowcaseEntry {
  return {
    date,
    type: 'feature',
    title: { ja: '新機能が入りました', en: 'A new feature has landed' },
    description: { ja: '説明', en: 'Description' },
    categories: [{ ja: '教材', en: 'Materials' }],
    showcase: {
      id,
      steps: [
        {
          image: '/showcase/step-01.webp',
          title: { ja: '教材を開く', en: 'Open a material' },
          description: { ja: '説明', en: 'Description' },
        },
      ],
    },
  }
}

const ENTRY = showcaseEntry(PUBLISHED, SHOWCASE_ID)

function launchAt(days: number) {
  vi.setSystemTime(new Date(`${PUBLISHED}T09:00:00`).getTime() + days * 24 * 60 * 60 * 1000)
}

describe('useUpdateShowcase', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    launchAt(0)
    entriesRef.current = [ENTRY]
    window.localStorage.clear()
    useShowcaseSeenStore.setState({ seenIds: [] })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  describe('全ての学習者に届ける', () => {
    it('初めて訪れた学習者にもバナーを出す', () => {
      const { result } = renderHook(() => useUpdateShowcase())

      expect(result.current.isBannerVisible).toBe(true)
      expect(result.current.entry).toBe(ENTRY)
    })

    it('初めて訪れただけでは既読にしない（見る前に消さない）', () => {
      renderHook(() => useUpdateShowcase())

      expect(useShowcaseSeenStore.getState().seenIds).toEqual([])
    })

    it('別の告知を既読済みの学習者にも、まだ見ていない告知のバナーを出す', () => {
      useShowcaseSeenStore.setState({ seenIds: ['another-showcase'] })

      const { result } = renderHook(() => useUpdateShowcase())

      expect(result.current.isBannerVisible).toBe(true)
    })

    it('バナーを触らずに離脱すると、次の起動でまた出る', () => {
      const first = renderHook(() => useUpdateShowcase())
      expect(first.result.current.isBannerVisible).toBe(true)
      first.unmount()

      const second = renderHook(() => useUpdateShowcase())

      expect(second.result.current.isBannerVisible).toBe(true)
    })
  })

  describe('見た人には二度と出さない', () => {
    it('バナーを閉じると既読になり、以後は出ない', () => {
      const { result } = renderHook(() => useUpdateShowcase())

      act(() => result.current.dismissBanner())

      expect(result.current.isBannerVisible).toBe(false)
      expect(useShowcaseSeenStore.getState().seenIds).toEqual([SHOWCASE_ID])
    })

    it('バナーからダイアログを開いた時点で既読になり、閉じてもバナーは戻らない', () => {
      const { result } = renderHook(() => useUpdateShowcase())

      act(() => result.current.openShowcase())
      expect(result.current.isDialogOpen).toBe(true)
      expect(result.current.isBannerVisible).toBe(false)
      expect(useShowcaseSeenStore.getState().seenIds).toEqual([SHOWCASE_ID])

      act(() => result.current.closeShowcase())
      expect(result.current.isDialogOpen).toBe(false)
      expect(result.current.isBannerVisible).toBe(false)
    })

    it('同じ告知を既読済みなら、起動してもバナーは出ない', () => {
      useShowcaseSeenStore.setState({ seenIds: [SHOWCASE_ID] })

      const { result } = renderHook(() => useUpdateShowcase())

      expect(result.current.isBannerVisible).toBe(false)
    })
  })

  describe('未読が複数あるときは 1 起動に 1 件ずつ', () => {
    const NEWER = showcaseEntry('2026-08-16', 'newer')
    const OLDER = showcaseEntry('2026-08-10', 'older')

    beforeEach(() => {
      entriesRef.current = [NEWER, OLDER]
    })

    it('どちらも未読なら、新しい方から出す', () => {
      const { result } = renderHook(() => useUpdateShowcase())

      expect(result.current.entry).toBe(NEWER)
    })

    it('新しい方を既読にしても、その起動では古い方に切り替わらない', () => {
      const { result } = renderHook(() => useUpdateShowcase())

      act(() => result.current.dismissBanner())

      expect(result.current.entry).toBe(NEWER)
      expect(result.current.isBannerVisible).toBe(false)
    })

    it('次の起動で、残った古い方のバナーを出す', () => {
      const first = renderHook(() => useUpdateShowcase())
      act(() => first.result.current.dismissBanner())
      first.unmount()

      const second = renderHook(() => useUpdateShowcase())

      expect(second.result.current.entry).toBe(OLDER)
      expect(second.result.current.isBannerVisible).toBe(true)
    })

    it('全部見終わるとバナーは出ない', () => {
      useShowcaseSeenStore.setState({ seenIds: ['newer', 'older'] })

      const { result } = renderHook(() => useUpdateShowcase())

      expect(result.current.entry).toBeNull()
      expect(result.current.isBannerVisible).toBe(false)
    })

    it('新しい方が掲載期間を過ぎていても、期間内で未読の古い方は出す', () => {
      entriesRef.current = [
        showcaseEntry('2026-08-01', 'expired'),
        showcaseEntry('2026-07-30', 'also-expired'),
        NEWER,
      ]
      useShowcaseSeenStore.setState({ seenIds: [] })
      const { result } = renderHook(() => useUpdateShowcase())

      expect(result.current.entry).toBe(NEWER)
    })
  })

  describe('古い告知は誰にも出さない（掲載期間）', () => {
    it.each([0, 1, 13])('公開から %i 日後はまだ出る', (days) => {
      launchAt(days)

      const { result } = renderHook(() => useUpdateShowcase())

      expect(result.current.isBannerVisible).toBe(true)
    })

    it.each([14, 15, 90])('公開から %i 日後は、未読の初回訪問者にも出さない', (days) => {
      launchAt(days)

      const { result } = renderHook(() => useUpdateShowcase())

      expect(result.current.isBannerVisible).toBe(false)
    })

    it('掲載期間を過ぎても既読化はしない（次の告知の判定に影響させない）', () => {
      launchAt(30)

      renderHook(() => useUpdateShowcase())

      expect(useShowcaseSeenStore.getState().seenIds).toEqual([])
    })

    it('公開日が未来のエントリは、その日が来るまで出さない', () => {
      launchAt(-1)

      const { result } = renderHook(() => useUpdateShowcase())

      expect(result.current.isBannerVisible).toBe(false)
    })

    it.each(['coming-soon', '2026-02-30', '2026-06-31', '2026-13-01', '2026-8-16', ''])(
      '日付として読めない %s は出さない（誤って出し続けるより出さない側に倒す）',
      (date) => {
        entriesRef.current = [{ ...ENTRY, date }]

        const { result } = renderHook(() => useUpdateShowcase())

        expect(result.current.isBannerVisible).toBe(false)
      }
    )
  })

  it('同じ日に出した別の告知は、前の告知を見た人にも出る', () => {
    useShowcaseSeenStore.setState({ seenIds: ['previous-showcase'] })
    entriesRef.current = [showcaseEntry(PUBLISHED, 'next-showcase')]

    const { result } = renderHook(() => useUpdateShowcase())

    expect(result.current.isBannerVisible).toBe(true)
  })

  describe('誰にも表示されない告知を開発時に知らせる', () => {
    it('掲載期間を過ぎた告知が最新のときは、id を挙げて警告する', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      launchAt(30)

      renderHook(() => useUpdateShowcase())

      expect(warn).toHaveBeenCalledWith(expect.stringContaining(SHOWCASE_ID))
    })

    it('最新でない告知が掲載期間を過ぎているときも、id を挙げて警告する', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      entriesRef.current = [ENTRY, showcaseEntry('2026-01-10', 'stale-showcase')]

      renderHook(() => useUpdateShowcase())

      expect(warn).toHaveBeenCalledWith(expect.stringContaining('stale-showcase'))
    })

    it('掲載期間内なら警告しない', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

      renderHook(() => useUpdateShowcase())

      expect(warn).not.toHaveBeenCalled()
    })

    it('告知が無いときは警告しない', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      entriesRef.current = []

      renderHook(() => useUpdateShowcase())

      expect(warn).not.toHaveBeenCalled()
    })

    it('告知文が上限を超えているときも警告する', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      entriesRef.current = [
        {
          ...ENTRY,
          showcase: {
            ...ENTRY.showcase,
            steps: [
              {
                ...ENTRY.showcase.steps[0],
                description: { ja: 'あ'.repeat(41), en: 'Step description' },
              },
            ],
          },
        },
      ]

      renderHook(() => useUpdateShowcase())

      expect(warn).toHaveBeenCalledWith(expect.stringContaining('ステップ 01 の説明'))
    })
  })

  it('showcase を持つエントリが無いときは、バナーを出さず既読化もしない', () => {
    entriesRef.current = []
    useShowcaseSeenStore.setState({ seenIds: ['2026-07-28'] })

    const { result } = renderHook(() => useUpdateShowcase())

    expect(result.current.entry).toBeNull()
    expect(result.current.isBannerVisible).toBe(false)
    act(() => result.current.dismissBanner())
    expect(useShowcaseSeenStore.getState().seenIds).toEqual(['2026-07-28'])
  })
})
