import { useQueryClient } from '@tanstack/react-query'
import { $desktopApi } from '@/lib/desktop-api'

/** 契約（CreateProjectThreadRequest）の message の上限 */
const MAX_MESSAGE_LENGTH = 10_000

/** 最初の質問が長すぎて送れないか。サーバーと同じく、絵文字なども 1 文字と数える */
export function isMessageTooLong(message: string): boolean {
  return Array.from(message).length > MAX_MESSAGE_LENGTH
}

/** プロジェクトの中に、まだ質問のない会話を作る。最初の質問を失わないよう、onCreated は作り終える前に画面を離れても呼ぶ */
export function useCreateProjectThread(
  projectId: string,
  onCreated: (threadId: string, message: string) => void
) {
  const queryClient = useQueryClient()
  const { mutate, isPending, isError } = $desktopApi.useMutation(
    'post',
    '/v1/projects/{project_id}/threads',
    {
      onSuccess: ({ id }, { params, body }) => {
        void queryClient.invalidateQueries({ queryKey: ['get', '/v1/threads'] })
        // 作り終える前に画面へ戻っていると、作る前の一覧が出ている
        void queryClient.invalidateQueries({
          queryKey: $desktopApi.queryOptions('get', '/v1/projects/{project_id}', { params })
            .queryKey,
        })
        onCreated(id, body.message)
      },
    }
  )
  return {
    /** message は最初の質問で、会話の題名になる。openThread は、画面を離れていれば呼ばない */
    createThread: (message: string, openThread: (threadId: string) => void) =>
      mutate(
        { params: { path: { project_id: projectId } }, body: { message } },
        { onSuccess: ({ id }) => openThread(id) }
      ),
    isPending,
    isError,
  }
}
