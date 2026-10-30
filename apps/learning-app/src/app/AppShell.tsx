import { Suspense, useCallback, useMemo, useState } from 'react'
import { Link, Outlet, useLocation, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useViewTransitionNavigate as useNavigate } from '@/lib/useViewTransitionNavigate'
import { ErrorBoundary } from 'react-error-boundary'
import { t } from '@/i18n/messages'
import { AppLayout } from '@/components/layout/AppLayout'
import type { SidebarCourse, SidebarInstructorQuestion } from '@/components/layout/AppLayout'
import ErrorFallback from '@/components/ErrorFallback'
import { useApi } from '@/lib/api-context'
import { useAuthUser } from '@/lib/auth-context'
import { useLayoutStore } from '@/stores/layoutStore'
import { useLocaleStore } from '@/stores/localeStore'
import { useThemeStore } from '@/stores/themeStore'
import { useRenameThread } from '@/features/chat'
import { isCourseClosed } from '@/lib/course-closure'
import { CHANGELOG_PATH, UpdateShowcase, useChangelogNotification } from '@/features/changelog'
import { SettingsDialog, useLocaleBootstrap } from '@/features/settings'

function AppShellContent() {
  const $api = useApi()
  const navigate = useNavigate()
  const location = useLocation()
  const params = useParams<{ courseSlug?: string; lectureSlug?: string; threadId?: string }>()
  const queryClient = useQueryClient()

  // サイドバーから特定スレッドを開く操作で、そのスレッド詳細を invalidate して最新化する。
  // スレッド詳細は staleTime で短時間キャッシュしており（連続トグルや戻る/進みでの再取得を
  // 避ける）、講師の回答はスレッド外で付くため、意図的に開く時はキャッシュ期間内でも即時に
  // 回答・既読を取り直せるようにする。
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

  // ストア
  const { sidebarOpen, toggleSidebar } = useLayoutStore()
  const { theme, toggleTheme } = useThemeStore()
  const { userName, onLogout } = useAuthUser()
  const [settingsOpen, setSettingsOpen] = useState(false)

  // データ取得（受講中コース + 講義を一括取得）
  const { data: coursesData } = $api.useSuspenseQuery('get', '/v1/users/me/courses')
  // サイドバーには最近 50 件のみ表示すれば足りるため limit を指定し、
  // スレッド数が多いユーザーでも API のレスポンス・DB クエリを無制限に肥大させない。
  const { data: threadsData } = $api.useQuery('get', '/v1/threads', {
    params: { query: { limit: 50 } },
  })
  // 講師への質問インボックス（回答が届いた質問のみ・横断一覧）
  const { data: inboxData } = $api.useQuery('get', '/v1/users/me/instructor-questions')

  // 起動時に DB 上の言語設定を Zustand / <html lang> に反映する。
  // 詳細は useLocaleBootstrap docstring を参照。
  useLocaleBootstrap()

  // 設定モーダルで言語切替された瞬間に画面全体を再 render させるため、
  // locale を購読して Outlet を <div key={locale}> でラップする。
  // 詳細は story_static-text-i18n.md §事前合意 7 を参照。
  const locale = useLocaleStore((s) => s.locale)

  const activeCourseSlug = params.courseSlug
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

  // URLからアクティブチャットIDを導出
  const activeChatId = params.threadId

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

  return (
    <>
      <AppLayout
        sidebarOpen={sidebarOpen}
        onToggleSidebar={toggleSidebar}
        courses={courses}
        activeCourseSlug={activeCourseSlug}
        activeLectureSlug={params.lectureSlug}
        activeChangelog={activeChangelog}
        hasUnreadChangelogNotification={hasUnreadChangelogNotification}
        recentChats={recentChats}
        activeChatId={activeChatId}
        instructorQuestions={instructorQuestions}
        user={{ email: userName }}
        theme={theme}
        renderHomeLink={(props) => <Link to="/" {...props} />}
        onNewChat={() => navigate('/chat')}
        onChangelogClick={() => navigate(CHANGELOG_PATH)}
        onCourseClick={(slug) => navigate(`/courses/${slug}`)}
        onLectureClick={(cs, ls) => navigate(`/courses/${cs}/lectures/${ls}`)}
        onChatClick={(id) => openThread(id)}
        onRenameChat={renameThread}
        onInstructorQuestionClick={(id) => {
          const threadId = inboxThreadByQuestionId.get(id)
          if (threadId) openThread(threadId, `?instructorQuestion=${id}`)
        }}
        onSettings={() => setSettingsOpen(true)}
        onToggleTheme={toggleTheme}
        onLogout={onLogout}
      >
        <div key={locale} className="h-full">
          <Outlet />
        </div>
      </AppLayout>
      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
      <UpdateShowcase />
    </>
  )
}

export default function AppShell() {
  return (
    <ErrorBoundary FallbackComponent={ErrorFallback}>
      <Suspense
        fallback={
          <div className="flex h-dvh items-center justify-center">{t('common_loading')}</div>
        }
      >
        <AppShellContent />
      </Suspense>
    </ErrorBoundary>
  )
}
