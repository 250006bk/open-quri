import { useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useClient } from '@/lib/api-context'

export function useRenameThread(): (threadId: string, title: string) => Promise<void> {
  const client = useClient()
  const queryClient = useQueryClient()

  return useCallback(
    async (threadId: string, title: string) => {
      const { error } = await client.PATCH('/v1/threads/{thread_id}', {
        params: { path: { thread_id: threadId } },
        body: { title },
      })
      if (error) {
        // エラーを握り潰すと、保存失敗時に編集内容が失われる
        throw new Error(`スレッド名の変更に失敗しました: ${JSON.stringify(error)}`)
      }
      // ここを削ると、リネームした画面以外の見出しが更新されないまま残る
      await queryClient.invalidateQueries({ queryKey: ['get', '/v1/threads'] })
    },
    [client, queryClient]
  )
}
