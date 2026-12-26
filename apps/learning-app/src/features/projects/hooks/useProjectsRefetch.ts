import { useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'

/** 表示しているプロジェクトの一覧と画面と、チャットの中の提案を、読み直させる */
export function useProjectsRefetch(): () => void {
  const queryClient = useQueryClient()
  return useCallback(() => {
    void queryClient.invalidateQueries({
      predicate: ({ queryKey: [, path] }) => /^\/v1\/project(s|-proposals)\b/.test(String(path)),
    })
  }, [queryClient])
}
