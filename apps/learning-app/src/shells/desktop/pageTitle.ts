import type { SidebarNavProps } from '@/components/layout/sidebar'

type PageTitleInput = Pick<
  SidebarNavProps,
  'courses' | 'recentChats' | 'activeChatId' | 'activeCourseSlug' | 'activeLectureSlug'
>

// 上端の行に出す、いま開いている画面の題名。サイドバーに出している一覧から引き、分からなければ null
export function pageTitle({
  courses = [],
  recentChats = [],
  activeChatId,
  activeCourseSlug,
  activeLectureSlug,
}: Readonly<PageTitleInput>): string | null {
  if (activeChatId) return recentChats.find((c) => c.id === activeChatId)?.title ?? null
  const course = courses.find((c) => c.slug === activeCourseSlug)
  if (!course) return null
  if (activeLectureSlug) {
    return course.lectures?.find((l) => l.slug === activeLectureSlug)?.title ?? null
  }
  return course.title
}
