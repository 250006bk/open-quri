import { useCallback, useMemo } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useViewTransitionNavigate as useNavigate } from '@/lib/useViewTransitionNavigate'
import type {
  RenderHomeLink,
  SidebarCourse,
  SidebarFooterProps,
  SidebarInstructorQuestion,
  SidebarNavProps,
} from '@/components/layout/sidebar'
import { useApi } from '@/lib/api-context'
import { useAuthUser } from '@/lib/auth-context'
import { useThemeStore } from '@/stores/themeStore'
import { useRenameThread } from '@/features/chat'
import { isCourseClosed } from '@/lib/course-closure'
import { CHANGELOG_PATH, useChangelogNotification } from '@/features/changelog'

// どのシェルでも同じサイドバーの中身（講座・最近のチャット・講師への質問・ユーザーのメニュー）と、その遷移
export function useShellSidebar({ onSettings }: { onSettings: () => void }): {
  navProps: SidebarNavProps & { renderHomeLink: RenderHomeLink }
  footerProps: SidebarFooterProps
} {
  const $api = useApi()
  const navigate = useNavigate()
  const location = useLocation()
  const params = useParams<{ courseSlug?: string; lectureSlug?: string; threadId?: string }>()
  const queryClient = useQueryClient()

  // 講師の回答はスレッドの外で付くため、サイドバーから開く時は staleTime 内でもスレッド詳細を取り直す。
  const openThread = useCallback(
    (threadId: string, search = '') => {
      queryClient.invalidateQueries({
        predicate: (q) =>
          q.queryKey[0] === 'get' &&
          q.queryKey[1] === '/v1/threads/{thread_id}' &&
          (q.queryKey[2] as { params?: { path?: { thread_id?: string } } } | undefined)?.params
            ?.path?.thread_id === threadId,
      })
      navigate(`/chat/${threadId}${search}`)
    },
    [queryClient, navigate]
  )

  const renameThread = useRenameThread()
  const { theme, toggleTheme } = useThemeStore()
  const { userName, onLogout } = useAuthUser()

  // データ取得（受講中コース + 講義を一括取得）
  const { data: coursesData } = $api.useSuspenseQuery('get', '/v1/users/me/courses')
  // スレッドが多いユーザーでも API と DB の負荷を抑えるため、サイドバーに出す最近の 50 件だけ取る。
  const { data: threadsData } = $api.useQuery('get', '/v1/threads', {
    params: { query: { limit: 50 } },
  })
  // 講師への質問インボックス（回答が届いた質問のみ・横断一覧）
  const { data: inboxData } = $api.useQuery('get', '/v1/users/me/instructor-questions')

  const activeChangelog = location.pathname === CHANGELOG_PATH
  const { hasUnreadChangelogNotification } = useChangelogNotification({
    isActive: activeChangelog,
  })

  // コース一覧をサイドバー形式にマッピング（lectures は既にネスト済み）
  const now = new Date()
  const courses: SidebarCourse[] = (coursesData ?? []).map((c) => ({
    slug: c.slug,
    title: c.title,
    closed: isCourseClosed(c.closes_at, now),
    lectures: c.lectures.map((l) => ({ slug: l.slug, title: l.title })),
  }))

  // スレッド一覧をサイドバー形式にマッピング（API 側で limit=50 済みなので slice 不要）
  const recentChats = (threadsData?.threads ?? []).map((t) => ({ id: t.id, title: t.title }))

  // 講師への質問インボックス（回答済みのみ）。未読 = answer_read_at が null。
  const instructorQuestions: SidebarInstructorQuestion[] = (inboxData?.items ?? []).map((q) => ({
    id: q.id,
    question: q.question_text,
    status: 'answered',
    unread: q.answer_read_at === null,
  }))
  // id → thread_id（クリック時に質問元スレッドへ遷移するため）
  const inboxThreadByQuestionId = useMemo(() => {
    const map = new Map<string, string>()
    for (const q of inboxData?.items ?? []) map.set(q.id, q.thread_id)
    return map
  }, [inboxData?.items])

  const renderHomeLink: RenderHomeLink = (props) => <Link to="/" {...props} />

  return {
    navProps: {
      courses,
      activeCourseSlug: params.courseSlug,
      activeLectureSlug: params.lectureSlug,
      recentChats,
      activeChatId: params.threadId,
      instructorQuestions,
      renderHomeLink,
      onNewChat: () => navigate('/chat'),
      onCourseClick: (slug) => navigate(`/courses/${slug}`),
      onLectureClick: (cs, ls) => navigate(`/courses/${cs}/lectures/${ls}`),
      onChatClick: (id) => openThread(id),
      onRenameChat: renameThread,
      onInstructorQuestionClick: (id) => {
        const threadId = inboxThreadByQuestionId.get(id)
        if (threadId) openThread(threadId, `?instructorQuestion=${id}`)
      },
    },
    footerProps: {
      user: { email: userName },
      theme,
      activeChangelog,
      hasUnreadChangelogNotification,
      onSettings,
      onToggleTheme: toggleTheme,
      onChangelogClick: () => navigate(CHANGELOG_PATH),
      onLogout,
    },
  }
}
