import { afterEach, describe, expect, it, vi } from 'vitest'
import { SHOWCASE_ENTRIES, type ShowcaseEntry } from './constants'
import { warnIfTextTooLong } from './showcaseTextLimits'

function entry(showcase: Partial<ShowcaseEntry['showcase']>): ShowcaseEntry {
  return {
    date: '2026-08-18',
    type: 'feature',
    title: { ja: '更新', en: 'Update' },
    description: { ja: '説明', en: 'Description' },
    categories: [{ ja: '教材', en: 'Materials' }],
    showcase: {
      id: 'test-showcase',
      steps: [
        {
          image: '/showcase/step-01.webp',
          title: { ja: '教材を開く', en: 'Open it' },
          description: { ja: '説明', en: 'Description' },
        },
      ],
      ...showcase,
    },
  }
}

function spyOnWarn() {
  return vi.spyOn(console, 'warn').mockImplementation(() => {})
}

describe('warnIfTextTooLong', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('上限に収まっている告知には何も言わない', () => {
    const warn = spyOnWarn()

    warnIfTextTooLong(
      entry({
        steps: [
          {
            image: '/showcase/step-01.webp',
            title: { ja: 'あ'.repeat(22), en: 'a'.repeat(38) },
            description: { ja: 'あ'.repeat(40), en: 'a'.repeat(80) },
          },
        ],
      })
    )

    expect(warn).not.toHaveBeenCalled()
  })

  it('告知が無いときは何も言わない', () => {
    const warn = spyOnWarn()

    warnIfTextTooLong(null)

    expect(warn).not.toHaveBeenCalled()
  })

  it('説明が 2 行に収まらない長さだと、番号を挙げて知らせる', () => {
    const warn = spyOnWarn()

    warnIfTextTooLong(
      entry({
        steps: [
          {
            image: '/showcase/step-01.webp',
            title: { ja: '教材を開く', en: 'Open it' },
            description: { ja: 'あ', en: 'a' },
          },
          {
            image: '/showcase/step-02.webp',
            title: { ja: '実行する', en: 'Run it' },
            description: { ja: 'あ'.repeat(41), en: 'a' },
          },
        ],
      })
    )

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('ステップ 02 の説明'))
  })

  it('見出しが長すぎると知らせる', () => {
    const warn = spyOnWarn()

    warnIfTextTooLong(
      entry({
        steps: [
          {
            image: '/showcase/step-01.webp',
            title: { ja: 'あ'.repeat(23), en: 'Open it' },
            description: { ja: '説明', en: 'Description' },
          },
        ],
      })
    )

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('ステップ 01 の見出し'))
  })

  // 開発時のコンソール警告は devtools を開いていないと気づけないので、CI でも落とす
  it('content.ts に書かれた実際の告知が、すべて上限に収まっている', () => {
    const messages: string[] = []
    vi.spyOn(console, 'warn').mockImplementation((message) => {
      messages.push(String(message))
    })

    SHOWCASE_ENTRIES.forEach((entry) => warnIfTextTooLong(entry))

    expect(messages).toEqual([])
  })

  it('英語の上限だけを超えていても知らせる', () => {
    const warn = spyOnWarn()

    warnIfTextTooLong(
      entry({
        steps: [
          {
            image: '/showcase/step-01.webp',
            title: { ja: '教材を開く', en: 'a'.repeat(39) },
            description: { ja: '説明', en: 'Description' },
          },
        ],
      })
    )

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('ステップ 01 の見出し（en）'))
  })
})
