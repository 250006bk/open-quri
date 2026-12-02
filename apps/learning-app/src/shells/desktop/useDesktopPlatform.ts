import { useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useHtmlArtifactPanelStore } from '@/features/html-artifacts'
import { useSlideArtifactPanelStore } from '@/features/slide-artifacts'
import type { Platform } from '@/lib/platform'

/** 欄に開くものごとの API のパスと、ID を渡すパラメータの名前 */
const ARTIFACT_QUERIES = {
  slides: { prefix: '/v1/slide-artifacts/', param: 'artifact_id' },
  html: { prefix: '/v1/html-artifacts/', param: 'artifact_id' },
} as const

type QueryInit = { params?: { path?: Record<string, unknown> } } | undefined

/** デスクトップ版だけが持つ操作。欄には最後に開いたもの（スライドか HTML の教材）を 1 つだけ出す */
export function useDesktopPlatform(): Platform {
  const openSlideArtifact = useSlideArtifactPanelStore((state) => state.openArtifact)
  const closeSlideArtifact = useSlideArtifactPanelStore((state) => state.close)
  const openHtmlArtifact = useHtmlArtifactPanelStore((state) => state.openArtifact)
  const closeHtmlArtifact = useHtmlArtifactPanelStore((state) => state.close)
  const queryClient = useQueryClient()

  return useMemo<Platform>(() => {
    // 欄は読んだものをキャッシュするので、AI が書き換えたら、そのものに関わるクエリだけを読み直させる
    const refetch = (artifact: keyof typeof ARTIFACT_QUERIES, id: string) => {
      const { prefix, param } = ARTIFACT_QUERIES[artifact]
      void queryClient.invalidateQueries({
        predicate: ({ queryKey: [, path, init] }) =>
          String(path).startsWith(prefix) && (init as QueryInit)?.params?.path?.[param] === id,
      })
    }
    return {
      openSlideArtifact: (artifactId) => {
        closeHtmlArtifact()
        openSlideArtifact(artifactId)
        refetch('slides', artifactId)
      },
      slideArtifactChanged: (artifactId) => refetch('slides', artifactId),
      openHtmlArtifact: (artifactId) => {
        closeSlideArtifact()
        openHtmlArtifact(artifactId)
        refetch('html', artifactId)
      },
      htmlArtifactChanged: (artifactId) => refetch('html', artifactId),
    }
  }, [closeSlideArtifact, closeHtmlArtifact, openSlideArtifact, openHtmlArtifact, queryClient])
}
