import { QueryErrorResetBoundary } from '@tanstack/react-query'
import { ArtifactPanelBoundary, ArtifactPanelFrame } from '@/components/artifact/artifact-panel'
import { useArtifactCheckpoint } from '@/lib/artifact-checkpoint-query'
import { $desktopApi } from '@/lib/desktop-api'
import { useTranslation } from '@/i18n/messages'
import { useSlideArtifactPanelStore } from '../stores/slideArtifactPanelStore'
import { SlideDeck } from './SlideDeck'

function SlideArtifactPanelContent({ artifactId }: Readonly<{ artifactId: string }>) {
  const t = useTranslation()
  const { checkpoint, slideIndex, setSlideIndex, selectCheckpoint, close } =
    useSlideArtifactPanelStore()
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
      if (data.kind !== 'slides') throw new Error(`unexpected artifact kind: ${data.kind}`)
      return data.markdown
    }
  )

  return (
    <ArtifactPanelFrame
      {...view}
      closeLabel={t('slide_artifacts_close')}
      onClose={close}
      onSelectCheckpoint={selectCheckpoint}
    >
      {(markdown) => (
        <div className="p-4">
          <SlideDeck
            markdown={markdown}
            slideIndex={slideIndex}
            onSlideIndexChange={setSlideIndex}
          />
        </div>
      )}
    </ArtifactPanelFrame>
  )
}

/** 開いているスライドを本文の横の欄に出す。開いていなければ何も出さない */
export function SlideArtifactPanel() {
  const t = useTranslation()
  const artifactId = useSlideArtifactPanelStore((state) => state.artifactId)
  const close = useSlideArtifactPanelStore((state) => state.close)
  if (artifactId === null) return null
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <ArtifactPanelBoundary
          artifactId={artifactId}
          loadFailedLabel={t('slide_artifacts_load_failed')}
          closeLabel={t('slide_artifacts_close')}
          onClose={close}
          onReset={reset}
        >
          <SlideArtifactPanelContent artifactId={artifactId} />
        </ArtifactPanelBoundary>
      )}
    </QueryErrorResetBoundary>
  )
}
