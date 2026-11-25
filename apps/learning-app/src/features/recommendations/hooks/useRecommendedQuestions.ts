import { useApi } from '@/lib/api-context'
import { t } from '@/i18n/messages'
import { resolveTopicName } from '@/lib/i18n'
import { useLocaleStore } from '@/stores/localeStore'
import { isRecommendationsEnabled } from '../featureFlags'
import type { RecommendationScope } from '../types'

/** 返す推薦質問の最大件数。チャット入力欄上のサジェスト pill 表示用の上限。 */
const MAX_QUESTIONS = 4

/** 苦手トピックの推薦を `recommended_topic_question_template`（ja: 「{topic}とはなんですか？」）に当てはめて質問にする。チャットの推薦カードと home のサジェストで共用する */
export function useRecommendedQuestions(scope?: RecommendationScope): {
  questions: string[]
  isLoading: boolean
} {
  const $api = useApi()
  const locale = useLocaleStore((s) => s.locale)
  const enabled = isRecommendationsEnabled()

  const query: { course_slug?: string; lecture_slug?: string } = {}
  if (scope?.courseSlug) query.course_slug = scope.courseSlug
  if (scope?.courseSlug && scope?.lectureSlug) query.lecture_slug = scope.lectureSlug

  const { data: topics, isLoading } = $api.useQuery(
    'get',
    '/v1/users/me/recommended-topics',
    Object.keys(query).length > 0 ? { params: { query } } : {},
    // 取得失敗は推薦を出さないだけにとどめ、ホーム/講義ページ全体は表示する
    { throwOnError: false, enabled }
  )

  // 推薦停止時はサジェスト/カードが出ないだけで、既存のサイレント劣化と同じ挙動になる。
  if (!enabled) {
    return { questions: [], isLoading: false }
  }

  const questions = (topics ?? [])
    .slice(0, MAX_QUESTIONS)
    .map((topic) => resolveTopicName(topic.names ?? [], locale, topic.slug))
    .filter((name): name is string => name !== null)
    .map((name) => t('recommended_topic_question_template', { topic: name }))

  return { questions, isLoading }
}
