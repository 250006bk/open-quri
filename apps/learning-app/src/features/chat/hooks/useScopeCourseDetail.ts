import { useApi } from '@/lib/api-context'

/** チャットのスコープが指すコースの詳細。表示名の解決と送信可否の判定で共有する。 */
export function useScopeCourseDetail(courseSlug: string | null | undefined) {
  const $api = useApi()
  return $api.useQuery(
    'get',
    '/v1/courses/{course_slug}',
    { params: { path: { course_slug: courseSlug! } } },
    { enabled: !!courseSlug }
  )
}
