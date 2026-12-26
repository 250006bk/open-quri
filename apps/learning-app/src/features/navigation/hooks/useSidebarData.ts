import { useCallback, useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useViewTransitionNavigate as useNavigate } from '@/lib/useViewTransitionNavigate'
import type { SidebarContentProps, SidebarInstructorQuestion } from '../components/SidebarContent'
import { useSidebarEntries } from './useSidebarEntries'
import { useApi } from '@/lib/api-context'
import { useAuthUser } from '@/lib/auth-context'
import { useThemeStore } from '@/stores/themeStore'

// ほかの機能が持つ操作。機能どうしは依存しないので、シェルが組み合わせて渡す（渡し忘れを型で止めるため必須。プロジェクトは、持つシェルだけが渡す）
export type SidebarConnections = Required<
  Pick<
    SidebarContentProps,
    | 'onSettings'
    | 'onRenameChat'
    | 'activeChangelog'
    | 'hasUnreadChangelogNotification'
    | 'onChangelogClick'
  >
> &
  Pick<SidebarContentProps, 'projects'>

// サイドバーの中身に渡すデータと、サイドバーからの遷移
export function useSidebarData(connections: SidebarConnections): SidebarContentProps {
  const $api = useApi()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const entries = useSidebarEntries()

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

  const { theme, toggleTheme } = useThemeStore()
  const { userName, onLogout } = useAuthUser()

  // 講師への質問インボックス（回答が届いた質問のみ・横断一覧）
  const { data: inboxData } = $api.useQuery('get', '/v1/users/me/instructor-questions')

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

  return {
    ...entries,
    instructorQuestions,
    onNewChat: () => navigate('/chat'),
    onCourseClick: (slug) => navigate(`/courses/${slug}`),
    onLectureClick: (cs, ls) => navigate(`/courses/${cs}/lectures/${ls}`),
    onChatClick: (id) => openThread(id),
    onInstructorQuestionClick: (id) => {
      const threadId = inboxThreadByQuestionId.get(id)
      if (threadId) openThread(threadId, `?instructorQuestion=${id}`)
    },
    user: { email: userName },
    theme,
    onToggleTheme: toggleTheme,
    onLogout,
    ...connections,
  }
}
