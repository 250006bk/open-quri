import { useState } from 'react'
import { QueryErrorResetBoundary } from '@tanstack/react-query'
import { ArtifactPanelBoundary, ArtifactPanelFrame } from '@/components/artifact/artifact-panel'
import { useArtifactCheckpoint } from '@/lib/artifact-checkpoint-query'
import { $desktopApi } from '@/lib/desktop-api'
import { useTranslation } from '@/i18n/messages'
import type { ArtifactResult } from '../frame-message'
import { resultLine } from '../result-line'
import { useHtmlArtifactPanelStore } from '../stores/htmlArtifactPanelStore'
import { HtmlArtifactFrame } from './HtmlArtifactFrame'

// 結果の欄は、教材を作る AI が quri.report の約束を守ったかを運用者が見るためのもの
function HtmlArtifactView({ html, title }: Readonly<{ html: string; title: string }>) {
  const t = useTranslation()
  const [result, setResult] = useState<ArtifactResult | null>(null)
  const line = result && resultLine(result, t)

  return (
    <>
      {line && (
        <p
          className="shrink-0 truncate border-b border-border px-3 py-1 text-xs text-muted-foreground"
          title={line}
        >
          {line}
        </p>
      )}
      <div className="min-h-0 flex-1">
        <HtmlArtifactFrame html={html} title={title} onReport={setResult} />
      </div>
    </>
  )
}

function HtmlArtifactPanelContent({ artifactId }: Readonly<{ artifactId: string }>) {
  const t = useTranslation()
  const { checkpoint, selectCheckpoint, close } = useHtmlArtifactPanelStore()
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
      if (data.kind !== 'html') throw new Error(`unexpected artifact kind: ${data.kind}`)
      return data.html
    }
  )

  return (
    <ArtifactPanelFrame
      {...view}
      closeLabel={t('html_artifacts_close')}
      onClose={close}
      onSelectCheckpoint={selectCheckpoint}
    >
      {/* 別のチェックポイントに切り替えたら（原稿が同じでも）、教材を初めから動かし直し、前の結果も消す */}
      {(html) => (
        <HtmlArtifactView
          key={`${artifactId}:${view.shownCheckpoint}`}
          html={html}
          title={view.artifact.title}
        />
      )}
    </ArtifactPanelFrame>
  )
}

/** 開いている HTML の教材を本文の横の欄に出す。開いていなければ何も出さない */
export function HtmlArtifactPanel() {
  const t = useTranslation()
  const artifactId = useHtmlArtifactPanelStore((state) => state.artifactId)
  const close = useHtmlArtifactPanelStore((state) => state.close)
  if (artifactId === null) return null
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <ArtifactPanelBoundary
          artifactId={artifactId}
          loadFailedLabel={t('html_artifacts_load_failed')}
          closeLabel={t('html_artifacts_close')}
          onClose={close}
          onReset={reset}
        >
          <HtmlArtifactPanelContent artifactId={artifactId} />
        </ArtifactPanelBoundary>
      )}
    </QueryErrorResetBoundary>
  )
}
