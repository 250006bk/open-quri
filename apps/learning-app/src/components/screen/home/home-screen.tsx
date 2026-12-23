import {
  PromptInput,
  PromptInputTextarea,
  PromptInputActions,
  PromptInputSubmit,
} from '@/components/ui/prompt-input'
import { ChatSuggestions, ChatSuggestion } from '@/components/ui/chat-suggestion'
import { useState } from 'react'
import { ArrowUp, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n/messages'
import { getContentLocaleAttributes } from '@/lib/content-locale'
import type { LectureScheduleItem } from '@/components/schedule/lecture-schedule-list'
import { ScheduleTimeline, type TimelineEntry } from '@/components/schedule/schedule-timeline'

// --- 型定義 ---

export type { LectureScheduleItem }

export type CourseSchedule = {
  courseSlug: string
  courseTitle: string
  /** API が選んだコースタイトル翻訳の locale。 */
  courseTitleLocale?: string
  /** 全講義数 */
  totalLectures: number
  pastLecture?: LectureScheduleItem
  nextLecture?: LectureScheduleItem
  /** 提供終了済み。「提供終了したコース」の折りたたみ領域に表示する */
  closed?: boolean
}

export type HomeScreenProps = {
  /** 挨拶メッセージ */
  greeting: string
  /** プロンプト入力のプレースホルダ */
  placeholder?: string
  /** プロンプト入力欄の現在値 */
  inputValue?: string
  /** プロンプト入力欄の現在値が変わった時のコールバック */
  onInputChange?: (value: string) => void
  /** 入力欄の上に表示するプロンプトサジェスト */
  promptSuggestions?: string[]
  /** コースごとの講義スケジュール */
  courseSchedules?: CourseSchedule[]
  /** 今日の日付（テスト/Storybook 用） */
  today?: Date
  /** プロンプト送信時のコールバック */
  onSubmit?: (value: string) => void
  /** プロンプトサジェストクリック時のコールバック */
  onPromptSuggestionClick?: (text: string) => void
  /** 講義クリック時のコールバック */
  onLectureClick?: (courseSlug: string, lectureSlug: string) => void
  /** コースクリック時のコールバック */
  onCourseClick?: (courseSlug: string) => void
}

function CourseList({
  courses,
  onCourseClick,
}: {
  courses: CourseSchedule[]
  onCourseClick?: (courseSlug: string) => void
}) {
  const t = useTranslation()
  return (
    <div className="divide-y divide-border rounded-xl border border-border bg-card/80 backdrop-blur-sm">
      {courses.map((course) => (
        <button
          key={course.courseSlug}
          onClick={() => onCourseClick?.(course.courseSlug)}
          className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left transition-colors hover:bg-muted/80 first:rounded-t-xl last:rounded-b-xl"
        >
          <span
            className="text-sm font-medium text-foreground"
            {...getContentLocaleAttributes(course.courseTitleLocale)}
          >
            {course.courseTitle}
          </span>
          <span className="text-xs text-muted-foreground">
            {t('home_courses_lecture_total', { count: course.totalLectures })}
          </span>
        </button>
      ))}
    </div>
  )
}

/** 新規チャットのウェルカム画面。props で受け取った状態を描画するだけ */
export function HomeScreen({
  greeting,
  placeholder,
  inputValue,
  onInputChange,
  promptSuggestions = [],
  courseSchedules = [],
  today,
  onSubmit,
  onPromptSuggestionClick,
  onLectureClick,
  onCourseClick,
}: HomeScreenProps) {
  const [closedExpanded, setClosedExpanded] = useState(false)
  const activeCourses = courseSchedules.filter((c) => !c.closed)
  const closedCourses = courseSchedules.filter((c) => c.closed)
  const t = useTranslation()
  const promptPlaceholder = placeholder ?? t('home_prompt_placeholder')

  // コース横断でタイムラインエントリを構築（提供終了したコースの講義は含めない）
  const timelineEntries: TimelineEntry[] = []
  for (const course of activeCourses) {
    if (course.pastLecture?.scheduledAt) {
      timelineEntries.push({
        slug: course.pastLecture.slug,
        courseSlug: course.courseSlug,
        title: course.pastLecture.title,
        courseTitle: course.courseTitle,
        courseTitleLocale: course.courseTitleLocale,
        titleLocale: course.pastLecture.titleLocale,
        scheduledAt: course.pastLecture.scheduledAt,
      })
    }
    if (course.nextLecture?.scheduledAt) {
      timelineEntries.push({
        slug: course.nextLecture.slug,
        courseSlug: course.courseSlug,
        title: course.nextLecture.title,
        courseTitle: course.courseTitle,
        courseTitleLocale: course.courseTitleLocale,
        titleLocale: course.nextLecture.titleLocale,
        scheduledAt: course.nextLecture.scheduledAt,
      })
    }
  }

  return (
    <div className="relative flex h-full flex-col overflow-y-auto px-6">
      {/* 上部スペーサー: 入力欄を中央付近に配置（縮まない） */}
      <div className="shrink-0 basis-[12vh] lg:basis-[30vh]" />

      {/* コンテンツ */}
      <div className="relative z-10 mx-auto w-full max-w-2xl space-y-8">
        {/* 挨拶 */}
        <div className="space-y-3 text-center">
          <h1 className="text-2xl font-medium tracking-tight text-foreground">{greeting}</h1>
        </div>

        {/* プロンプトサジェスト + 入力 */}
        <div className="space-y-4">
          {promptSuggestions.length > 0 && (
            <ChatSuggestions className="justify-center">
              {promptSuggestions.map((text) => (
                <ChatSuggestion key={text} onClick={() => onPromptSuggestionClick?.(text)}>
                  {text}
                </ChatSuggestion>
              ))}
            </ChatSuggestions>
          )}
          <PromptInput
            onSubmit={(e) => {
              e.preventDefault()
              const form = e.currentTarget
              const textarea = form.querySelector('textarea')
              if (textarea?.value && onSubmit) {
                onSubmit(textarea.value)
              }
            }}
          >
            <PromptInputTextarea
              placeholder={promptPlaceholder}
              value={inputValue}
              onChange={(event) => onInputChange?.(event.currentTarget.value)}
            />
            <PromptInputActions>
              <PromptInputSubmit>
                <ArrowUp className="size-4" />
                <span className="sr-only">{t('common_send')}</span>
              </PromptInputSubmit>
            </PromptInputActions>
          </PromptInput>
        </div>

        {activeCourses.length > 0 && (
          <>
            {/* 受講中のコース */}
            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">
                {t('home_courses_heading')}
              </p>
              <CourseList courses={activeCourses} onCourseClick={onCourseClick} />
            </div>

            {/* 直近のスケジュール */}
            {timelineEntries.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-medium text-muted-foreground">
                  {t('home_schedule_heading')}
                </p>
                <ScheduleTimeline
                  entries={timelineEntries}
                  today={today}
                  onLectureClick={onLectureClick}
                />
              </div>
            )}
          </>
        )}

        {/* 提供終了したコース（折りたたみ） */}
        {closedCourses.length > 0 && (
          <div>
            <button
              onClick={() => setClosedExpanded(!closedExpanded)}
              aria-expanded={closedExpanded}
              className="mb-2 flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ChevronRight
                className={cn('size-3 transition-transform', closedExpanded && 'rotate-90')}
              />
              {t('home_closed_courses_heading')}
            </button>
            {closedExpanded && <CourseList courses={closedCourses} onCourseClick={onCourseClick} />}
          </div>
        )}
      </div>

      {/* 下部スペーサー */}
      <div className="shrink-0 basis-8" />
    </div>
  )
}
