import { Suspense, useState } from 'react'
import { useParams } from 'react-router-dom'
import { QueryErrorResetBoundary } from '@tanstack/react-query'
import { ErrorBoundary } from 'react-error-boundary'
import ErrorFallback from '@/components/ErrorFallback'
import { ProjectScreen } from '@/components/screen/project/project-screen'
import { useChatStore, useChatStream } from '@/features/chat'
import { isMessageTooLong, useCreateProjectThread, useProject } from '@/features/projects'
import { useTranslation } from '@/i18n/messages'
import { useViewTransitionNavigate } from '@/lib/useViewTransitionNavigate'

function ProjectContent({ projectId }: Readonly<{ projectId: string }>) {
  const navigate = useViewTransitionNavigate()
  const project = useProject(projectId)
  const { sendMessage } = useChatStream()
  const [tooLong, setTooLong] = useState(false)
  const { createThread, isPending, isError, unsentMessage } = useCreateProjectThread(
    projectId,
    (threadId, message) => {
      // sendMessage は、ストアにない会話を新しい会話として送る。作った会話に送らせるため、先に空の会話を置く
      useChatStore.getState().setMessages(threadId, [], null)
      sendMessage(message, { threadId })
    }
  )

  const createError = isError ? 'failed' : undefined

  const startChat = (text: string) => {
    setTooLong(isMessageTooLong(text))
    if (!isMessageTooLong(text)) createThread(text, (threadId) => navigate(`/chat/${threadId}`))
  }

  return (
    <ProjectScreen
      title={project.title}
      goal={project.goal}
      description={project.description}
      chats={project.threads}
      starting={isPending}
      unsentMessage={unsentMessage}
      startError={tooLong ? 'too_long' : createError}
      onSubmit={startChat}
      onChatClick={(chat) => navigate(`/chat/${chat.id}`)}
    />
  )
}

/** プロジェクトの画面（デスクトップ版だけのページ） */
export default function ProjectPage() {
  const t = useTranslation()
  const { projectId } = useParams<{ projectId: string }>()
  if (!projectId) return null

  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <ErrorBoundary FallbackComponent={ErrorFallback} onReset={reset} resetKeys={[projectId]}>
          <Suspense
            fallback={
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                {t('common_loading')}
              </div>
            }
          >
            {/* 別のプロジェクトに移ったら、書きかけの質問や失敗の表示を持ち越さない */}
            <ProjectContent key={projectId} projectId={projectId} />
          </Suspense>
        </ErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  )
}
