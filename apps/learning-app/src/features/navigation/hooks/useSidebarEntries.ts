import { useParams } from 'react-router-dom'
import type { SidebarChat, SidebarCourse } from '../components/SidebarContent'
import { useApi } from '@/lib/api-context'
import { isCourseClosed } from '@/lib/course-closure'

// サイドバーに並べる講座と最近のチャットと、いま開いている講座・講義・スレッド
export function useSidebarEntries(): {
  courses: SidebarCourse[]
  recentChats: SidebarChat[]
  activeCourseSlug?: string
  activeLectureSlug?: string
  activeChatId?: string
} {
  const $api = useApi()
  const params = useParams<{ courseSlug?: string; lectureSlug?: string; threadId?: string }>()

  // データ取得（受講中コース + 講義を一括取得）
  const { data: coursesData } = $api.useSuspenseQuery('get', '/v1/users/me/courses')
  // スレッドが多いユーザーでも API と DB の負荷を抑えるため、サイドバーに出す最近の 50 件だけ取る。
  const { data: threadsData } = $api.useQuery('get', '/v1/threads', {
    params: { query: { limit: 50 } },
  })

  const now = new Date()
  return {
    courses: (coursesData ?? []).map((c) => ({
      slug: c.slug,
      title: c.title,
      titleLocale: c.title_locale,
      closed: isCourseClosed(c.closes_at, now),
      lectures: c.lectures.map((l) => ({
        slug: l.slug,
        title: l.title,
        titleLocale: l.title_locale,
      })),
    })),
    recentChats: (threadsData?.threads ?? []).map((t) => ({ id: t.id, title: t.title })),
    activeCourseSlug: params.courseSlug,
    activeLectureSlug: params.lectureSlug,
    activeChatId: params.threadId,
  }
}
