import { useMutationState, useQueryClient } from '@tanstack/react-query'
import type { components } from '@quri/contracts/desktop-types'
import { $desktopApi } from '@/lib/desktop-api'
import { useProjectsRefetch } from './useProjectsRefetch'

/** 作るプロジェクトの内容 */
export type ProjectContent = components['schemas']['AcceptProjectProposalRequest']

/** AI がチャットに出したプロジェクトの提案と、受け入れる・見送る操作 */
export function useProjectProposal(proposalId: string) {
  const queryClient = useQueryClient()
  const refetchProjects = useProjectsRefetch()
  const init = { params: { path: { proposal_id: proposalId } } }
  const query = $desktopApi.queryOptions('get', '/v1/project-proposals/{proposal_id}', init)
  const { data: proposal, isError: isLoadError } = $desktopApi.useQuery(
    'get',
    '/v1/project-proposals/{proposal_id}',
    init
  )

  // カードが作り直されても、返事の途中や失敗が分かるよう、返事の状態は提案の ID で引く
  const replyKey = ['project-proposal-reply', proposalId]
  const lastReply = useMutationState({
    filters: { mutationKey: replyKey },
    select: (mutation) => mutation.state.status,
  }).at(-1)
  const options = {
    mutationKey: replyKey,
    onSuccess: (replied: NonNullable<typeof proposal>) =>
      queryClient.setQueryData(query.queryKey, replied),
    // 失敗したときも読み直す。別の提案から作った後で、もう返事できないことがあるため
    onSettled: refetchProjects,
  }
  const accept = $desktopApi.useMutation(
    'post',
    '/v1/project-proposals/{proposal_id}/accept',
    options
  )
  const dismiss = $desktopApi.useMutation(
    'post',
    '/v1/project-proposals/{proposal_id}/dismiss',
    options
  )
  return {
    proposal,
    isLoadError,
    accept: (body: ProjectContent) => accept.mutate({ ...init, body }),
    dismiss: () => dismiss.mutate(init),
    isReplying: lastReply === 'pending',
    isReplyError: lastReply === 'error',
  }
}
