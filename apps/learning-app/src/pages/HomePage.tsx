import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { useViewTransitionNavigate as useNavigate } from '@/lib/useViewTransitionNavigate'
import { HomeScreen } from '@/components/screen/home/home-screen'
import type { CourseSchedule } from '@/components/screen/home/home-screen'
import { useApi } from '@/lib/api-context'
import { useChatStream } from '@/features/chat'
import { useRecommendedQuestions } from '@/features/recommendations'
import { useTranslation } from '@/i18n/messages'
import { trackEvent } from '@/lib/analytics'
import { isCourseClosed } from '@/lib/course-closure'

type HomeOutletContext = {
  initialPrompt: string | null
  consumeInitialPrompt: () => void
}

export default function HomePage() {
  const t = useTranslation()
  const navigate = useNavigate()
  const $api = useApi()
  const { sendMessage } = useChatStream()
  const { questions: recommendedQuestions } = useRecommendedQuestions()
  const outletContext = useOutletContext<HomeOutletContext | null>()
  const [inputValue, setInputValue] = useState('')
  const initialPrompt = outletContext?.initialPrompt
  const consumeInitialPrompt = outletContext?.consumeInitialPrompt

  useEffect(() => {
    if (!initialPrompt) return
    setInputValue(initialPrompt)
    consumeInitialPrompt?.()
  }, [initialPrompt, consumeInitialPrompt])

  const promptSuggestions =
    recommendedQuestions.length > 0
      ? recommendedQuestions
      : [
          t('home_suggest_summarize'),
          t('home_suggest_explain_terms'),
          t('home_suggest_check_understanding'),
        ]

  // WebShell が既にフェッチ済みなので TanStack Query のキャッシュから取得（追加リクエストなし）
  const { data: coursesData } = $api.useSuspenseQuery('get', '/v1/users/me/courses')

  // 開いたままの画面でも closes_at を過ぎたら終了扱いにするため、メモ化せず描画のたびに現在時刻で計算する
  const now = new Date()
  const courseSchedules: CourseSchedule[] = (coursesData ?? []).map((course) => {
    const scheduled = course.lectures
      .filter((l) => l.scheduled_at != null)
      .map((l) => ({ ...l, scheduledAt: new Date(l.scheduled_at!) }))
      .sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime())

    // 一番近い過去の講義（now以前で最も新しいもの）
    const pastLectures = scheduled.filter((l) => l.scheduledAt.getTime() <= now.getTime())
    const past = pastLectures.length > 0 ? pastLectures[pastLectures.length - 1] : undefined

    // 一番近い未来の講義（nowより後で最も古いもの）
    const next = scheduled.find((l) => l.scheduledAt.getTime() > now.getTime())

    return {
      courseSlug: course.slug,
      courseTitle: course.title,
      courseTitleLocale: course.title_locale,
      totalLectures: course.lectures.length,
      closed: isCourseClosed(course.closes_at, now),
      pastLecture: past
        ? {
            slug: past.slug,
            title: past.title,
            titleLocale: past.title_locale,
            scheduledAt: past.scheduled_at!,
          }
        : undefined,
      nextLecture: next
        ? {
            slug: next.slug,
            title: next.title,
            titleLocale: next.title_locale,
            scheduledAt: next.scheduled_at!,
          }
        : undefined,
    }
  })

  const handleSubmit = (text: string) => {
    const requestToken = sendMessage(text)
    setInputValue('')
    // chat_message_send: ホームからの送信は常に新規スレッド・スコープなし
    trackEvent('chat_message_send', {
      screen_name: 'home',
      thread_kind: 'new',
      thread_correlation_id: requestToken,
      scope_type: 'none',
      attached_material_count: 0,
      message_length: text.length,
    })
    navigate(`/chat/${requestToken}`)
  }

  const handleLectureClick = (courseSlug: string, lectureSlug: string) => {
    navigate(`/courses/${courseSlug}/lectures/${lectureSlug}`)
  }

  return (
    <HomeScreen
      greeting={t('home_greeting')}
      promptSuggestions={promptSuggestions}
      courseSchedules={courseSchedules}
      inputValue={inputValue}
      onInputChange={setInputValue}
      onSubmit={handleSubmit}
      onPromptSuggestionClick={handleSubmit}
      onLectureClick={handleLectureClick}
      onCourseClick={(courseSlug) => navigate(`/courses/${courseSlug}`)}
    />
  )
}
