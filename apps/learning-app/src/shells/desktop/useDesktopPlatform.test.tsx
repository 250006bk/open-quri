import { act, renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { useHtmlArtifactPanelStore } from '@/features/html-artifacts'
import { useMarkdownArtifactPanelStore } from '@/features/markdown-artifacts'
import { useSlideArtifactPanelStore } from '@/features/slide-artifacts'
import { useDesktopPlatform } from './useDesktopPlatform'

const SLIDE_ID = '11111111-1111-1111-1111-111111111111'
const ARTIFACT_ID = '22222222-2222-2222-2222-222222222222'
const OTHER_ID = '33333333-3333-3333-3333-333333333333'
const TEXT_ID = '44444444-4444-4444-4444-444444444444'

const artifactKey = (artifactId: string) => [
  'get',
  '/v1/artifacts/{artifact_id}',
  { params: { path: { artifact_id: artifactId } } },
]
const artifactCheckpointKey = (artifactId: string) => [
  'get',
  '/v1/artifacts/{artifact_id}/checkpoints/{checkpoint}',
  { params: { path: { artifact_id: artifactId, checkpoint: 1 } } },
]

const PROJECTS_KEY = ['get', '/v1/projects']
const PROJECT_KEY = [
  'get',
  '/v1/projects/{project_id}',
  { params: { path: { project_id: OTHER_ID } } },
]
const PROPOSAL_KEY = [
  'get',
  '/v1/project-proposals/{proposal_id}',
  { params: { path: { proposal_id: OTHER_ID } } },
]

function setup() {
  const queryClient = new QueryClient()
  for (const key of [
    artifactKey(SLIDE_ID),
    artifactKey(ARTIFACT_ID),
    artifactCheckpointKey(ARTIFACT_ID),
    artifactKey(OTHER_ID),
    artifactKey(TEXT_ID),
    artifactCheckpointKey(TEXT_ID),
    PROJECTS_KEY,
    PROJECT_KEY,
    PROPOSAL_KEY,
  ]) {
    queryClient.setQueryData(key, {})
  }
  const { result } = renderHook(
    () => ({ platform: useDesktopPlatform(), location: useLocation() }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <MemoryRouter>
          <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
        </MemoryRouter>
      ),
    }
  )
  const invalidated = (key: unknown[]) => queryClient.getQueryState(key)?.isInvalidated
  const pathname = () => result.current.location.pathname
  return { platform: result.current.platform, invalidated, pathname }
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
    expect(invalidated(artifactKey(SLIDE_ID))).toBe(false)
  })

  it('テキスト教材を開くと、開いていたスライドを閉じ、その教材を最新から読み直す', () => {
    const { platform, invalidated } = setup()
    useSlideArtifactPanelStore.getState().openArtifact(SLIDE_ID)

    platform.openMarkdownArtifact?.(TEXT_ID)

    expect(useMarkdownArtifactPanelStore.getState().artifactId).toBe(TEXT_ID)
    expect(useSlideArtifactPanelStore.getState().artifactId).toBeNull()
    expect(invalidated(artifactKey(TEXT_ID))).toBe(true)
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

    expect(invalidated(artifactKey(TEXT_ID))).toBe(true)
    expect(invalidated(artifactCheckpointKey(TEXT_ID))).toBe(true)
    expect(invalidated(artifactKey(OTHER_ID))).toBe(false)
    expect(invalidated(artifactKey(ARTIFACT_ID))).toBe(false)
  })

  it('AI がスライドを書き換えたら、そのスライドのクエリだけを読み直させる', () => {
    const { platform, invalidated } = setup()

    platform.slideArtifactChanged?.(SLIDE_ID)

    expect(invalidated(artifactKey(SLIDE_ID))).toBe(true)
    expect(invalidated(artifactKey(ARTIFACT_ID))).toBe(false)
  })

  it('AI がプロジェクトを提案した・変えたら、プロジェクトの一覧と画面と提案だけを読み直させる', () => {
    const { platform, invalidated } = setup()

    platform.projectsChanged?.()

    expect(invalidated(PROJECTS_KEY)).toBe(true)
    expect(invalidated(PROJECT_KEY)).toBe(true)
    expect(invalidated(PROPOSAL_KEY)).toBe(true)
    expect(invalidated(artifactKey(SLIDE_ID))).toBe(false)
  })

  it('プロジェクトを開くと、その画面に移る', () => {
    const { platform, pathname } = setup()

    act(() => platform.openProject?.(OTHER_ID))

    expect(pathname()).toBe(`/projects/${OTHER_ID}`)
  })
})
