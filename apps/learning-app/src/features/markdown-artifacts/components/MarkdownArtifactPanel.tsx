import { QueryErrorResetBoundary } from '@tanstack/react-query'
import { ArtifactPanelBoundary, ArtifactPanelFrame } from '@/components/artifact/artifact-panel'
import { useArtifactCheckpoint } from '@/lib/artifact-checkpoint-query'
import { $desktopApi } from '@/lib/desktop-api'
import { useTranslation } from '@/i18n/messages'
import { useMarkdownArtifactPanelStore } from '../stores/markdownArtifactPanelStore'
import { MarkdownArtifactDocument } from './MarkdownArtifactDocument'

function MarkdownArtifactPanelContent({ artifactId }: Readonly<{ artifactId: string }>) {
  const t = useTranslation()
  const { checkpoint, selectCheckpoint, close } = useMarkdownArtifactPanelStore()
  const view = useArtifactCheckpoint(
    checkpoint,
    $desktopApi.queryOptions('get', '/v1/artifacts/{artifact_id}', {
      params: { path: { artifact_id: artifactId } },
    }),
    (shown) =>
      $desktopApi.queryOptions('get', '/v1/artifacts/{artifact_id}/checkpoints/{checkpoint}', {
        params: { path: { artifact_id: artifactId, checkpoint: shown } },
      }),
    (data) => {
      // 種類の違う教材の原稿をこの欄の描き方で描かない。投げると欄の境界が読めなかったと知らせる
      if (data.kind !== 'markdown') throw new Error(`unexpected artifact kind: ${data.kind}`)
      return data.markdown
    }
  )

  return (
    <ArtifactPanelFrame
      {...view}
      closeLabel={t('markdown_artifacts_close')}
      onClose={close}
      onSelectCheckpoint={selectCheckpoint}
    >
      {(markdown) => <MarkdownArtifactDocument markdown={markdown} />}
    </ArtifactPanelFrame>
  )
}

/** 開いているテキスト教材を本文の横の欄に出す。開いていなければ何も出さない */
export function MarkdownArtifactPanel() {
  const t = useTranslation()
  const artifactId = useMarkdownArtifactPanelStore((state) => state.artifactId)
  const close = useMarkdownArtifactPanelStore((state) => state.close)
  if (artifactId === null) return null
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <ArtifactPanelBoundary
          artifactId={artifactId}
          loadFailedLabel={t('markdown_artifacts_load_failed')}
          closeLabel={t('markdown_artifacts_close')}
          onClose={close}
          onReset={reset}
        >
          <MarkdownArtifactPanelContent artifactId={artifactId} />
        </ArtifactPanelBoundary>
      )}
    </QueryErrorResetBoundary>
  )
}
