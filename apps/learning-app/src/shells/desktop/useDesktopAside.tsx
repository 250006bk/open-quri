import type { ReactNode } from 'react'
import { SlideArtifactPanel, useSlideArtifactPanelStore } from '@/features/slide-artifacts'
import { HtmlArtifactPanel, useHtmlArtifactPanelStore } from '@/features/html-artifacts'
import { MarkdownArtifactPanel, useMarkdownArtifactPanelStore } from '@/features/markdown-artifacts'

/** 本文の横の欄に出すもの。開いていなければ undefined（欄そのものを出さない） */
export function useDesktopAside(): ReactNode | undefined {
  const slideArtifactOpen = useSlideArtifactPanelStore((state) => state.artifactId !== null)
  const htmlArtifactOpen = useHtmlArtifactPanelStore((state) => state.artifactId !== null)
  const markdownArtifactOpen = useMarkdownArtifactPanelStore((state) => state.artifactId !== null)
  // 開くときにほかを閉じる約束が破れて 2 つ以上開いていても、欄は 1 つだけ描く（スライド、HTML教材、テキスト教材の順に優先する）
  if (slideArtifactOpen) return <SlideArtifactPanel />
  if (htmlArtifactOpen) return <HtmlArtifactPanel />
  if (markdownArtifactOpen) return <MarkdownArtifactPanel />
  return undefined
}
