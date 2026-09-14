import { useCallback, useState } from 'react'
import { SHOWCASE_ENTRIES, SHOWCASE_WINDOW_DAYS, type ShowcaseEntry } from '../constants'
import { warnIfTextTooLong } from '../showcaseTextLimits'
import { useShowcaseSeenStore } from '../stores/showcaseSeenStore'

const DAY_MS = 24 * 60 * 60 * 1000

/** 期間を切らないと、何ヶ月も前の更新を初めて訪れた人に「新着」として見せてしまう */
function isWithinWindow(date: string, now: number): boolean {
  const parsed = parseIsoDate(date)
  if (parsed === null) return false
  const elapsed = now - parsed
  return elapsed >= 0 && elapsed < SHOWCASE_WINDOW_DAYS * DAY_MS
}

/** new Date() は 2026-02-30 を 3/1 に繰り上げるので、書き間違いが有効な日付として通り、意図より遅い期間で告知が出てしまう */
function parseIsoDate(date: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!match) return null
  const [, year, month, day] = match.map(Number)
  const parsed = new Date(year, month - 1, day)
  const isRealDate =
    parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day
  return isRealDate ? parsed.getTime() : null
}

// 掲載期間を過ぎた告知は警告もエラーも出さずに誰にも表示されないので、開発時だけ気づけるようにする
function warnIfNeverVisible(entry: ShowcaseEntry, now: number): void {
  if (import.meta.env.PROD || isWithinWindow(entry.date, now)) return

  console.warn(
    `[update-showcase] 告知 "${entry.showcase.id}" は掲載期間（${SHOWCASE_WINDOW_DAYS} 日）を過ぎているため、バナーには出ません。今から告知するなら、当日の日付でエントリを作ってそちらに showcase を付けてください。`
  )
}

type UpdateShowcase = {
  entry: ShowcaseEntry | null
  isBannerVisible: boolean
  isDialogOpen: boolean
  openShowcase: () => void
  closeShowcase: () => void
  dismissBanner: () => void
}

export function useUpdateShowcase(): UpdateShowcase {
  const seenIds = useShowcaseSeenStore((s) => s.seenIds)
  const markSeen = useShowcaseSeenStore((s) => s.markSeen)
  const [isDialogOpen, setIsDialogOpen] = useState(false)

  // 既読にした直後に次の未読が繰り上がると、1 回の起動で何枚も出る
  const [entry] = useState(() => {
    const launchedAt = Date.now()
    SHOWCASE_ENTRIES.forEach((candidate) => {
      warnIfNeverVisible(candidate, launchedAt)
      warnIfTextTooLong(candidate)
    })

    const seen = useShowcaseSeenStore.getState().seenIds
    return (
      SHOWCASE_ENTRIES.find(
        (candidate) =>
          !seen.includes(candidate.showcase.id) && isWithinWindow(candidate.date, launchedAt)
      ) ?? null
    )
  })

  const markCurrentSeen = useCallback(() => {
    if (entry !== null) markSeen(entry.showcase.id)
  }, [entry, markSeen])

  const openShowcase = useCallback(() => {
    markCurrentSeen()
    setIsDialogOpen(true)
  }, [markCurrentSeen])

  return {
    entry,
    isBannerVisible: entry !== null && !seenIds.includes(entry.showcase.id),
    isDialogOpen,
    openShowcase,
    closeShowcase: useCallback(() => setIsDialogOpen(false), []),
    dismissBanner: markCurrentSeen,
  }
}
