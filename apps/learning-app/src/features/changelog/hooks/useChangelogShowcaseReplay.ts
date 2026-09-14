import { useCallback, useState } from 'react'
import type { ShowcaseEntry } from '../constants'
import { useShowcaseSeenStore } from '../stores/showcaseSeenStore'

type ShowcaseReplay = {
  entry: ShowcaseEntry | null
  start: (entry: ShowcaseEntry) => void
  end: () => void
}

export function useChangelogShowcaseReplay(): ShowcaseReplay {
  const markSeen = useShowcaseSeenStore((s) => s.markSeen)
  const [entry, setEntry] = useState<ShowcaseEntry | null>(null)

  const start = useCallback(
    (next: ShowcaseEntry) => {
      // 更新履歴から開いた告知を既読にしないと、次の起動で同じバナーが再表示される
      markSeen(next.showcase.id)
      setEntry(next)
    },
    [markSeen]
  )

  return { entry, start, end: useCallback(() => setEntry(null), []) }
}
