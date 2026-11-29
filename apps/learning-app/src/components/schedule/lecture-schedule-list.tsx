import { Badge } from '@/components/ui/badge'
import { formatScheduleParts } from '@/lib/date'
import { useLocaleStore } from '@/stores/localeStore'
import { useTranslation } from '@/i18n/messages'
import { getContentLocaleAttributes } from '@/lib/content-locale'
import { Calendar } from 'lucide-react'

export type LectureScheduleItem = {
  slug: string
  title: string
  /** API が選んだ講義タイトル翻訳の locale。省略時は本文方向を自動判定する。 */
  titleLocale?: string
  /** ISO 8601 date-time */
  scheduledAt?: string
}

export function LectureScheduleList({
  lectures,
  nextSlug,
  onLectureClick,
}: {
  lectures: LectureScheduleItem[]
  nextSlug?: string
  onLectureClick?: (lecture: LectureScheduleItem) => void
}) {
  const t = useTranslation()
  const locale = useLocaleStore((s) => s.locale)
  if (lectures.length === 0) return null

  return (
    <div className="grid grid-cols-[auto_1fr_auto] divide-y divide-border rounded-xl border border-border bg-card/80 backdrop-blur-sm">
      {lectures.map((lecture) => {
        const badge = lecture.slug === nextSlug ? t('course_lecture_next_badge') : undefined
        const schedule = lecture.scheduledAt
          ? formatScheduleParts(lecture.scheduledAt, locale)
          : null
        return (
          <button
            key={lecture.slug}
            onClick={() => onLectureClick?.(lecture)}
            className="col-span-3 grid cursor-pointer grid-cols-subgrid items-center gap-5 px-4 py-3 text-start transition-colors hover:bg-muted/80 first:rounded-t-xl last:rounded-b-xl"
          >
            {schedule ? (
              <span className="flex items-center gap-1 whitespace-nowrap text-xs tabular-nums text-foreground/70">
                <Calendar className="size-3" />
                <span>{schedule.date}</span>
                <span>{schedule.time}</span>
              </span>
            ) : (
              <span className="text-xs text-muted-foreground/50">
                {t('course_lecture_date_unknown')}
              </span>
            )}
            <span
              className="min-w-0 truncate text-sm font-medium text-foreground"
              {...getContentLocaleAttributes(lecture.titleLocale)}
            >
              {lecture.title}
            </span>
            {/* グリッド3列目のセルを維持 */}
            {badge ? <Badge variant="muted">{badge}</Badge> : <span />}
          </button>
        )
      })}
    </div>
  )
}
