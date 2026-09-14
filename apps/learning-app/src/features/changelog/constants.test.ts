import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChangelogEntry } from './content'

const entriesRef = vi.hoisted(() => ({ current: [] as ChangelogEntry[] }))

vi.mock('./content', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./content')>()),
  get changelogEntries() {
    return entriesRef.current
  },
}))

function entry(date: string, showcaseId?: string): ChangelogEntry {
  return {
    date,
    type: 'feature',
    title: { ja: '更新', en: 'Update' },
    description: { ja: '説明', en: 'Description' },
    categories: [{ ja: '教材', en: 'Materials' }],
    ...(showcaseId === undefined
      ? {}
      : {
          showcase: {
            id: showcaseId,
            steps: [
              {
                image: '/showcase/step-01.webp',
                title: { ja: '見出し', en: 'Title' },
                description: { ja: '説明', en: 'Description' },
              },
            ],
          },
        }),
  }
}

async function loadShowcaseIds() {
  vi.resetModules()
  return (await import('./constants')).SHOWCASE_ENTRIES.map((e) => e.showcase.id)
}

describe('SHOWCASE_ENTRIES', () => {
  beforeEach(() => {
    entriesRef.current = []
  })

  it('告知を持つエントリを、日付の新しい順に並べる', async () => {
    entriesRef.current = [entry('2026-08-16', 'newest'), entry('2026-07-28', 'older')]

    expect(await loadShowcaseIds()).toEqual(['newest', 'older'])
  })

  it('並び順が日付の降順でなくても、日付の新しい順に並べ直す', async () => {
    entriesRef.current = [entry('2026-07-28', 'older'), entry('2026-08-16', 'newest')]

    expect(await loadShowcaseIds()).toEqual(['newest', 'older'])
  })

  it('告知を持たないエントリは、それが最新でも含めない', async () => {
    entriesRef.current = [entry('2026-08-20'), entry('2026-08-16', 'newest')]

    expect(await loadShowcaseIds()).toEqual(['newest'])
  })

  it('同じ日付に告知が 2 件あるときは、両方を並び順のまま残す', async () => {
    entriesRef.current = [entry('2026-08-16', 'first'), entry('2026-08-16', 'second')]

    expect(await loadShowcaseIds()).toEqual(['first', 'second'])
  })

  it('告知を持つエントリが無いときは空', async () => {
    entriesRef.current = [entry('2026-08-16'), entry('2026-07-28')]

    expect(await loadShowcaseIds()).toEqual([])
  })
})
