import { useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useHtmlArtifactPanelStore } from '@/features/html-artifacts'
import { useMarkdownArtifactPanelStore } from '@/features/markdown-artifacts'
import { useSlideArtifactPanelStore } from '@/features/slide-artifacts'
import type { Platform } from '@/lib/platform'

/** 欄に開く種類ごとの、欄の状態と API のパス */
const ARTIFACT_PANELS = {
  slides: { store: useSlideArtifactPanelStore, prefix: '/v1/slide-artifacts/' },
  html: { store: useHtmlArtifactPanelStore, prefix: '/v1/html-artifacts/' },
  markdown: { store: useMarkdownArtifactPanelStore, prefix: '/v1/markdown-artifacts/' },
} as const

type ArtifactPanelKind = keyof typeof ARTIFACT_PANELS

type QueryInit = { params?: { path?: Record<string, unknown> } } | undefined

/** デスクトップ版だけが持つ操作。欄には最後に開いたもの（スライド・HTML・テキストの教材）を 1 つだけ出す */
export function useDesktopPlatform(): Platform {
  const queryClient = useQueryClient()

  return useMemo<Platform>(() => {
    // 欄は読んだものをキャッシュするので、AI が書き換えたら、そのものに関わるクエリだけを読み直させる
    const refetch = (kind: ArtifactPanelKind, id: string) => {
      const { prefix } = ARTIFACT_PANELS[kind]
      void queryClient.invalidateQueries({
        predicate: ({ queryKey: [, path, init] }) =>
          String(path).startsWith(prefix) && (init as QueryInit)?.params?.path?.artifact_id === id,
      })
    }
    const open = (kind: ArtifactPanelKind, id: string) => {
      for (const [other, { store }] of Object.entries(ARTIFACT_PANELS)) {
        if (other !== kind) store.getState().close()
      }
      ARTIFACT_PANELS[kind].store.getState().openArtifact(id)
      refetch(kind, id)
    }
    return {
      openSlideArtifact: (artifactId) => open('slides', artifactId),
      slideArtifactChanged: (artifactId) => refetch('slides', artifactId),
      openHtmlArtifact: (artifactId) => open('html', artifactId),
      htmlArtifactChanged: (artifactId) => refetch('html', artifactId),
      openMarkdownArtifact: (artifactId) => open('markdown', artifactId),
      markdownArtifactChanged: (artifactId) => refetch('markdown', artifactId),
    }
  }, [queryClient])
}
