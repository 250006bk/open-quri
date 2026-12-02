import { renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { useHtmlArtifactPanelStore } from '@/features/html-artifacts'
import { useMarkdownArtifactPanelStore } from '@/features/markdown-artifacts'
import { useSlideArtifactPanelStore } from '@/features/slide-artifacts'
import { useDesktopPlatform } from './useDesktopPlatform'

const SLIDE_ID = '11111111-1111-1111-1111-111111111111'
const ARTIFACT_ID = '22222222-2222-2222-2222-222222222222'
const OTHER_ID = '33333333-3333-3333-3333-333333333333'
const TEXT_ID = '44444444-4444-4444-4444-444444444444'

const slideArtifactKey = (artifactId: string) => [
  'get',
  '/v1/slide-artifacts/{artifact_id}',
  { params: { path: { artifact_id: artifactId } } },
]
const artifactKey = (artifactId: string) => [
  'get',
  '/v1/html-artifacts/{artifact_id}',
  { params: { path: { artifact_id: artifactId } } },
]
const artifactCheckpointKey = (artifactId: string) => [
  'get',
  '/v1/html-artifacts/{artifact_id}/checkpoints/{checkpoint}',
  { params: { path: { artifact_id: artifactId, checkpoint: 1 } } },
]

const markdownArtifactKey = (artifactId: string) => [
  'get',
  '/v1/markdown-artifacts/{artifact_id}',
  { params: { path: { artifact_id: artifactId } } },
]
const markdownArtifactCheckpointKey = (artifactId: string) => [
  'get',
  '/v1/markdown-artifacts/{artifact_id}/checkpoints/{checkpoint}',
  { params: { path: { artifact_id: artifactId, checkpoint: 1 } } },
]

function setup() {
  const queryClient = new QueryClient()
  for (const key of [
    slideArtifactKey(SLIDE_ID),
    artifactKey(ARTIFACT_ID),
    artifactCheckpointKey(ARTIFACT_ID),
    artifactKey(OTHER_ID),
    markdownArtifactKey(TEXT_ID),
    markdownArtifactCheckpointKey(TEXT_ID),
    markdownArtifactKey(OTHER_ID),
  ]) {
    queryClient.setQueryData(key, {})
  }
  const { result } = renderHook(() => useDesktopPlatform(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  })
  const invalidated = (key: unknown[]) => queryClient.getQueryState(key)?.isInvalidated
  return { platform: result.current, invalidated }
}

afterEach(() => {
  useSlideArtifactPanelStore.getState().close()
  useHtmlArtifactPanelStore.getState().close()
  useMarkdownArtifactPanelStore.getState().close()
})

describe('useDesktopPlatform', () => {
  it('HTML の教材を開くと、開いていたスライドを閉じ、その教材を最新から読み直す', () => {
    const { platform, invalidated } = setup()
    useSlideArtifactPanelStore.getState().openArtifact(SLIDE_ID)

    platform.openHtmlArtifact?.(ARTIFACT_ID)

    expect(useHtmlArtifactPanelStore.getState().artifactId).toBe(ARTIFACT_ID)
    expect(useSlideArtifactPanelStore.getState().artifactId).toBeNull()
    expect(invalidated(artifactKey(ARTIFACT_ID))).toBe(true)
  })

  it('スライドを開くと、開いていた HTML の教材を閉じる', () => {
    const { platform } = setup()
    useHtmlArtifactPanelStore.getState().openArtifact(ARTIFACT_ID)

    platform.openSlideArtifact?.(SLIDE_ID)

    expect(useSlideArtifactPanelStore.getState().artifactId).toBe(SLIDE_ID)
    expect(useHtmlArtifactPanelStore.getState().artifactId).toBeNull()
  })

  it('AI が HTML の教材を書き換えたら、その教材のクエリだけを読み直させる', () => {
    const { platform, invalidated } = setup()

    platform.htmlArtifactChanged?.(ARTIFACT_ID)

    expect(invalidated(artifactKey(ARTIFACT_ID))).toBe(true)
    expect(invalidated(artifactCheckpointKey(ARTIFACT_ID))).toBe(true)
    expect(invalidated(artifactKey(OTHER_ID))).toBe(false)
    expect(invalidated(slideArtifactKey(SLIDE_ID))).toBe(false)
  })

  it('テキスト教材を開くと、開いていたスライドを閉じ、その教材を最新から読み直す', () => {
    const { platform, invalidated } = setup()
    useSlideArtifactPanelStore.getState().openArtifact(SLIDE_ID)

    platform.openMarkdownArtifact?.(TEXT_ID)

    expect(useMarkdownArtifactPanelStore.getState().artifactId).toBe(TEXT_ID)
    expect(useSlideArtifactPanelStore.getState().artifactId).toBeNull()
    expect(invalidated(markdownArtifactKey(TEXT_ID))).toBe(true)
  })

  it('テキスト教材を開くと、開いていた HTML の教材を閉じる', () => {
    const { platform } = setup()
    useHtmlArtifactPanelStore.getState().openArtifact(ARTIFACT_ID)

    platform.openMarkdownArtifact?.(TEXT_ID)

    expect(useMarkdownArtifactPanelStore.getState().artifactId).toBe(TEXT_ID)
    expect(useHtmlArtifactPanelStore.getState().artifactId).toBeNull()
  })

  it.each([
    ['スライド', 'openSlideArtifact', SLIDE_ID],
    ['HTML の教材', 'openHtmlArtifact', ARTIFACT_ID],
  ] as const)('%sを開くと、開いていたテキスト教材を閉じる', (_name, open, artifactId) => {
    const { platform } = setup()
    useMarkdownArtifactPanelStore.getState().openArtifact(TEXT_ID)

    platform[open]?.(artifactId)

    expect(useMarkdownArtifactPanelStore.getState().artifactId).toBeNull()
  })

  it('AI がテキスト教材を書き換えたら、その教材のクエリだけを読み直させる', () => {
    const { platform, invalidated } = setup()

    platform.markdownArtifactChanged?.(TEXT_ID)

    expect(invalidated(markdownArtifactKey(TEXT_ID))).toBe(true)
    expect(invalidated(markdownArtifactCheckpointKey(TEXT_ID))).toBe(true)
    expect(invalidated(markdownArtifactKey(OTHER_ID))).toBe(false)
    expect(invalidated(artifactKey(ARTIFACT_ID))).toBe(false)
  })

  it('AI がスライドを書き換えたら、そのスライドのクエリだけを読み直させる', () => {
    const { platform, invalidated } = setup()

    platform.slideArtifactChanged?.(SLIDE_ID)

    expect(invalidated(slideArtifactKey(SLIDE_ID))).toBe(true)
    expect(invalidated(artifactKey(ARTIFACT_ID))).toBe(false)
  })
})
