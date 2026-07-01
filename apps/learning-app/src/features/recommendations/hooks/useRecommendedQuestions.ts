import { useApi } from '@/lib/api-context'
import { t } from '@/i18n/messages'
import { useLocaleStore } from '@/stores/localeStore'
import { isRecommendationsEnabled } from '../featureFlags'
import type { RecommendationScope } from '../types'

/** 返す推薦質問の最大件数。チャット入力欄上のサジェスト pill 表示用の上限。 */
const MAX_QUESTIONS = 4

type TopicName = { locale: string; name: string }

function pickDisplayName(names: TopicName[], locale: string): string | undefined {
  return names.find((n) => n.locale === locale)?.name ?? names[0]?.name
}

/**
 * 苦手トピックの推薦質問テキストを取得するフック。
 *
 * `GET /v1/users/me/recommended-topics` で受け取った PageRank ベースの推薦トピックを
 * 「{topic}とはなんですか？」テンプレートに当てはめて、最大 4 件の質問テキストとして返す。
 *
 * チャット会話画面の推薦カードと home 画面のプロンプトサジェストで共用する。
 *
 * @param scope - 絞り込みスコープ（{@link RecommendationScope}）。
 *   `courseSlug` を指定するとコース限定、`courseSlug` + `lectureSlug` で講義限定になる。
 *   `lectureSlug` のみ指定しても `courseSlug` がない場合は無視される（所属コース横断）。
 */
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
    // enabled=false で fetch 自体を止める（推薦停止の暫定フラグ）。
    // 推薦取得失敗時は推薦カード非表示にとどめ、ホーム/講義ページ全体は表示する（サイレント劣化）。
    { throwOnError: false, enabled }
  )

  // 推薦停止時はサジェスト/カードが出ないだけで、既存のサイレント劣化と同じ挙動になる。
  if (!enabled) {
    return { questions: [], isLoading: false }
  }

  const questions = (topics ?? [])
    .slice(0, MAX_QUESTIONS)
    .map((topic) => pickDisplayName(topic.names ?? [], locale))
    .filter((name): name is string => !!name)
    .map((name) => t('recommended_topic_question_template', { topic: name }))

  return { questions, isLoading }
}
