import { useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ProjectProposal, useProjectsRefetch } from '@/features/projects'
import { useHtmlArtifactPanelStore } from '@/features/html-artifacts'
import { useMarkdownArtifactPanelStore } from '@/features/markdown-artifacts'
import { useSlideArtifactPanelStore } from '@/features/slide-artifacts'
import type { Platform } from '@/lib/platform'
import { useViewTransitionNavigate } from '@/lib/useViewTransitionNavigate'

/** 欄に開く種類ごとの、欄の状態 */
const ARTIFACT_PANELS = {
  slides: useSlideArtifactPanelStore,
  html: useHtmlArtifactPanelStore,
  markdown: useMarkdownArtifactPanelStore,
} as const

type ArtifactPanelKind = keyof typeof ARTIFACT_PANELS

type QueryInit = { params?: { path?: Record<string, unknown> } } | undefined

/** デスクトップ版だけが持つ操作。欄には最後に開いたもの（スライド・HTML・テキストの教材）を 1 つだけ出す */
export function useDesktopPlatform(): Platform {
  const queryClient = useQueryClient()
  const navigate = useViewTransitionNavigate()
  const refetchProjects = useProjectsRefetch()

  return useMemo<Platform>(() => {
    // 欄は読んだものをキャッシュするので、AI が書き換えたら、そのものに関わるクエリだけを読み直させる
    const refetch = (id: string) => {
      void queryClient.invalidateQueries({
        predicate: ({ queryKey: [, path, init] }) =>
          String(path).startsWith('/v1/artifacts/') &&
          (init as QueryInit)?.params?.path?.artifact_id === id,
      })
    }
    const open = (kind: ArtifactPanelKind, id: string) => {
      for (const [other, store] of Object.entries(ARTIFACT_PANELS)) {
        if (other !== kind) store.getState().close()
      }
      ARTIFACT_PANELS[kind].getState().openArtifact(id)
      refetch(id)
    }
    return {
      openSlideArtifact: (artifactId) => open('slides', artifactId),
      slideArtifactChanged: refetch,
      openHtmlArtifact: (artifactId) => open('html', artifactId),
      htmlArtifactChanged: refetch,
      openMarkdownArtifact: (artifactId) => open('markdown', artifactId),
      markdownArtifactChanged: refetch,
      openProject: (projectId) => navigate(`/projects/${projectId}`),
      ProjectProposal,
      projectsChanged: refetchProjects,
    }
  }, [queryClient, navigate, refetchProjects])
}
