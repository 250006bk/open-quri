import { useCallback, useRef } from 'react'

type MaterialCoverListItem = {
  document_type: string
  file_type?: string | null
  indexing_status: string
  thumbnail_url?: string | null
}

export const MATERIAL_COVER_POLL_INTERVAL_MS = 2_000

export function shouldPollMaterialCovers(
  materials: readonly MaterialCoverListItem[] | undefined
): boolean {
  return (
    materials?.some(
      (material) =>
        material.document_type === 'file' &&
        material.file_type === 'pdf' &&
        material.thumbnail_url == null &&
        (material.indexing_status === 'pending' || material.indexing_status === 'processing')
    ) ?? false
  )
}

export function useRefreshMaterialCoversOnError(
  refetchMaterials: () => unknown,
  routeKey: string
): () => void {
  const refreshState = useRef({ routeKey, hasRefetchedExpiredCovers: false })

  return useCallback(() => {
    if (refreshState.current.routeKey !== routeKey) {
      refreshState.current = { routeKey, hasRefetchedExpiredCovers: false }
    }
    if (refreshState.current.hasRefetchedExpiredCovers) return
    refreshState.current.hasRefetchedExpiredCovers = true
    void refetchMaterials()
  }, [refetchMaterials, routeKey])
}
