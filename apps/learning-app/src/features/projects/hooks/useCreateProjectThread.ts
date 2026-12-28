import { useMutationState, useQueryClient } from '@tanstack/react-query'
import type { components } from '@quri/contracts/desktop-types'
import { $desktopApi } from '@/lib/desktop-api'

type CreateThreadRequest = components['schemas']['CreateProjectThreadRequest']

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
  const init = { params: { path: { project_id: projectId } } }

  // 画面を離れて戻っても、作っている途中や失敗が分かり、質問を送り直せるよう、作成の状態はプロジェクトの ID で引く
  const creationKey = ['project-thread-creation', projectId]
  const lastCreation = useMutationState({
    filters: { mutationKey: creationKey },
    select: ({ state }) => ({
      status: state.status,
      // 作り始める直前の一瞬は、まだ入っていない
      message: (state.variables as { body: CreateThreadRequest } | undefined)?.body.message,
    }),
  }).at(-1)
  const options = {
    mutationKey: creationKey,
    // 既定では、画面を離れて 5 分たつと、送れなかった質問が消える
    gcTime: Infinity,
    onSuccess: ({ id }: { id: string }, { body }: { body: CreateThreadRequest }) => {
      void queryClient.invalidateQueries({ queryKey: ['get', '/v1/threads'] })
      // 作り終える前に画面へ戻っていると、作る前の一覧が出ている
      void queryClient.invalidateQueries({
        queryKey: $desktopApi.queryOptions('get', '/v1/projects/{project_id}', init).queryKey,
      })
      onCreated(id, body.message)
    },
  }
  const { mutate } = $desktopApi.useMutation('post', '/v1/projects/{project_id}/threads', options)
  return {
    /** message は最初の質問で、会話の題名になる。openThread は、画面を離れていれば呼ばない */
    createThread: (message: string, openThread: (threadId: string) => void) =>
      mutate({ ...init, body: { message } }, { onSuccess: ({ id }) => openThread(id) }),
    isPending: lastCreation?.status === 'pending',
    isError: lastCreation?.status === 'error',
    /** 会話を作っている途中か、作れなかった質問 */
    unsentMessage: lastCreation?.status === 'success' ? undefined : lastCreation?.message,
  }
}
