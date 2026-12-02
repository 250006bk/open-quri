import type { ReactNode } from 'react'
import { SlideArtifactPanel, useSlideArtifactPanelStore } from '@/features/slide-artifacts'
import { HtmlArtifactPanel, useHtmlArtifactPanelStore } from '@/features/html-artifacts'

/** 本文の横の欄に出すもの。開いていなければ undefined（欄そのものを出さない） */
export function useDesktopAside(): ReactNode | undefined {
  const slideArtifactOpen = useSlideArtifactPanelStore((state) => state.artifactId !== null)
  const htmlArtifactOpen = useHtmlArtifactPanelStore((state) => state.artifactId !== null)
  // 開くときにもう一方を閉じる約束が破れて両方開いていても、欄は 1 つだけ描く（スライドを優先する）
  if (slideArtifactOpen) return <SlideArtifactPanel />
  if (htmlArtifactOpen) return <HtmlArtifactPanel />
  return undefined
}
