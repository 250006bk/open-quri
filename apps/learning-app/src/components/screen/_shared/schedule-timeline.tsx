import { formatScheduleParts } from '@/lib/date'
import { useLocaleStore } from '@/stores/localeStore'
import { useTranslation } from '@/i18n/messages'
import { getContentLocaleAttributes } from '@/lib/content-locale'
import { Circle, Clock } from 'lucide-react'
import type { Locale } from '@/stores/localeStore'

// --- 型定義 ---

export type TimelineEntry = {
  slug: string
  courseSlug: string
  title: string
  courseTitle: string
  /** API が選んだ講義タイトル翻訳の locale。 */
  titleLocale?: string
  /** API が選んだコースタイトル翻訳の locale。 */
  courseTitleLocale?: string
  /** ISO 8601 date-time */
  scheduledAt: string
}

export type ScheduleTimelineProps = {
  /** 1つ以上のコースにまたがる講義予定。日時順に表示される。 */
  entries: TimelineEntry[]
  /** 現在日付の上書き。主にテストと Storybook 用。 */
  today?: Date
  /** 講義行を選択したときのコールバック。 */
  onLectureClick?: (courseSlug: string, lectureSlug: string) => void
}

// --- ユーティリティ ---

function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

type DateGroup = {
  dateKey: string
  dateLabel: string
  isPast: boolean
  isToday: boolean
  entries: TimelineEntry[]
}

function buildDateGroups(entries: TimelineEntry[], today: Date, locale: Locale): DateGroup[] {
  const todayKey = toDateKey(today)
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const groups: DateGroup[] = []

  for (const entry of entries) {
    const entryDate = new Date(entry.scheduledAt)
    const key = toDateKey(entryDate)
    const isPast = entryDate.getTime() < todayStart.getTime()
    const isToday = key === todayKey

    const last = groups[groups.length - 1]
    if (last && last.dateKey === key) {
      last.entries.push(entry)
    } else {
      groups.push({
        dateKey: key,
        dateLabel: formatScheduleParts(entry.scheduledAt, locale).date,
        isPast,
        isToday,
        entries: [entry],
      })
    }
  }
  return groups
}

// --- コンポーネント ---

/**
 * 学習者が講義予定をすばやく確認できるよう、講義を日付ごとにまとめて表示する。
 *
 * @summary コースの講義予定を日付ごとに表示するタイムライン
 */
export function ScheduleTimeline({ entries, today, onLectureClick }: ScheduleTimelineProps) {
  const locale = useLocaleStore((s) => s.locale)
  const now = today ?? new Date()
  const sorted = [...entries].sort(
    (a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime()
  )
  const dateGroups = buildDateGroups(sorted, now, locale)

  // 今日マーカーの挿入位置: 最初の未来グループ（isToday でもなく isPast でもない）の前
  // isToday のグループがあれば今日マーカーは不要（ドットで表現）
  const hasTodayGroup = dateGroups.some((g) => g.isToday)
  const todayMarkerIdx = hasTodayGroup ? -1 : dateGroups.findIndex((g) => !g.isPast)

  if (dateGroups.length === 0) return null

  return (
    <div className="relative rounded-xl border border-border bg-card/80 py-4 ps-4 pe-2 backdrop-blur-sm">
      {/* 全体を通る縦線 */}
      <div
        className="absolute start-[calc(1rem+4.5px)] top-4 bottom-4 w-px"
        style={{
          background:
            'linear-gradient(to bottom, transparent, var(--color-border) 10%, var(--color-border) 90%, transparent)',
        }}
      />
      <div className="relative space-y-4">
        {dateGroups.flatMap((group, gi) => {
          const items = []
          if (todayMarkerIdx === gi) {
            items.push(<TodayMarker key="today" />)
          }
          items.push(
            <DateGroupRow key={group.dateKey} group={group} onLectureClick={onLectureClick} />
          )
          return items
        })}
        {/* 全て過去 & 今日のグループなし → 末尾に今日マーカー */}
        {!hasTodayGroup && todayMarkerIdx === -1 && <TodayMarker key="today" />}
      </div>
    </div>
  )
}

function TodayMarker() {
  const t = useTranslation()
  return (
    <div className="relative flex items-center py-4">
      <div className="relative z-10 size-2.5 shrink-0 rounded-full bg-accent ring-2 ring-accent/30" />
      <span className="ms-3 text-xs font-medium text-accent">{t('home_schedule_today')}</span>
      <div className="ms-3 h-px flex-1 bg-gradient-to-r from-accent/20 via-accent/20 via-90% to-transparent rtl:bg-gradient-to-l" />
    </div>
  )
}

function DateGroupRow({
  group,
  onLectureClick,
}: {
  group: DateGroup
  onLectureClick?: (courseSlug: string, lectureSlug: string) => void
}) {
  const t = useTranslation()
  const locale = useLocaleStore((s) => s.locale)
  return (
    <div className={group.isToday ? 'py-4' : ''}>
      {/* 日付行: ドット + 日付を横並び */}
      <div className="relative flex items-center">
        {group.isToday ? (
          <div className="relative z-10 size-2.5 shrink-0 rounded-full bg-accent ring-2 ring-accent/30" />
        ) : (
          <Circle className="relative z-10 size-2.5 shrink-0 fill-foreground text-foreground" />
        )}
        <p className="ms-3 text-xs font-medium tabular-nums text-foreground/70">
          {group.isToday ? t('home_schedule_today') : group.dateLabel}
        </p>
        {group.isToday && (
          <div className="ms-3 h-px flex-1 bg-gradient-to-r from-accent/20 via-accent/20 via-90% to-transparent rtl:bg-gradient-to-l" />
        )}
      </div>

      {/* 講義リスト */}
      <div className="relative mt-1 space-y-1">
        {group.entries.map((entry) => (
          <div key={`${entry.courseSlug}-${entry.slug}`} className="flex">
            <button
              onClick={() => onLectureClick?.(entry.courseSlug, entry.slug)}
              className="ms-3.5 flex min-w-0 flex-1 cursor-pointer items-start gap-3 rounded-md px-2 py-1.5 text-start transition-colors hover:bg-muted/80"
            >
              <span className="min-w-0 flex-1">
                <span
                  className="block truncate text-sm font-medium text-foreground"
                  {...getContentLocaleAttributes(entry.titleLocale)}
                >
                  {entry.title}
                </span>
                <span
                  className="block truncate text-xs text-muted-foreground"
                  {...getContentLocaleAttributes(entry.courseTitleLocale)}
                >
                  {entry.courseTitle}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1 pt-0.5 text-xs tabular-nums text-muted-foreground">
                <Clock className="size-3" />
                {formatScheduleParts(entry.scheduledAt, locale).time}
              </span>
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
