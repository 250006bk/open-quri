import { Suspense, useState } from 'react'
import { RotateCcw, X } from 'lucide-react'
import { ErrorBoundary, type FallbackProps } from 'react-error-boundary'
import { QueryErrorResetBoundary } from '@tanstack/react-query'
import { $desktopApi } from '@/lib/desktop-api'
import { checkpointLabels } from '@/lib/checkpoint-label'
import { useTranslation } from '@/i18n/messages'
import { useUiLocale } from '@/stores/localeStore'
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

function HtmlArtifactPanelBody({
  failedLabel,
  viewKey,
  html,
  title,
  onBackToLatest,
}: Readonly<{
  failedLabel: string | null
  viewKey: string
  html: string | undefined
  title: string
  onBackToLatest: () => void
}>) {
  const t = useTranslation()
  if (failedLabel !== null) {
    return (
      <div role="alert" className="flex flex-col gap-3 p-4 text-sm">
        <p className="text-foreground">
          {t('common_checkpoint_load_failed', { time: failedLabel })}
        </p>
        <button
          type="button"
          className="self-start rounded-md border border-border px-2 py-1 text-xs transition-colors hover:bg-muted"
          onClick={onBackToLatest}
        >
          {t('common_checkpoint_back_to_latest')}
        </button>
      </div>
    )
  }
  if (html === undefined) {
    return <p className="p-4 text-sm text-muted-foreground">{t('common_loading')}</p>
  }
  // 別のチェックポイントに切り替えたら（原稿が同じでも）、教材を初めから動かし直し、前の結果も消す
  return <HtmlArtifactView key={viewKey} html={html} title={title} />
}

function HtmlArtifactPanelContent({ artifactId }: Readonly<{ artifactId: string }>) {
  const t = useTranslation()
  const locale = useUiLocale()
  const { checkpoint, selectCheckpoint, close } = useHtmlArtifactPanelStore()
  const { data: artifact } = $desktopApi.useSuspenseQuery(
    'get',
    '/v1/html-artifacts/{artifact_id}',
    { params: { path: { artifact_id: artifactId } } }
  )
  const shownCheckpoint = checkpoint ?? artifact.current_checkpoint
  const showingOlder = shownCheckpoint !== artifact.current_checkpoint
  const { data: older, isError: olderFailed } = $desktopApi.useQuery(
    'get',
    '/v1/html-artifacts/{artifact_id}/checkpoints/{checkpoint}',
    { params: { path: { artifact_id: artifactId, checkpoint: shownCheckpoint } } },
    { enabled: showingOlder }
  )
  const html = showingOlder ? older?.html : artifact.html
  const labels = checkpointLabels(artifact.checkpoints, { locale })

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-10 shrink-0 items-center gap-2 border-b border-border px-3">
        <span className="min-w-0 flex-1 truncate text-sm font-medium" title={artifact.title}>
          {artifact.title}
        </span>
        <select
          aria-label={t('common_checkpoint_select')}
          className="rounded-md border border-border bg-background px-1.5 py-0.5 text-xs"
          value={shownCheckpoint}
          onChange={(event) => {
            const selected = Number(event.target.value)
            selectCheckpoint(selected === artifact.current_checkpoint ? null : selected)
          }}
        >
          {artifact.checkpoints.map(({ checkpoint: v }) => (
            <option key={v} value={v}>
              {v === artifact.current_checkpoint
                ? t('common_checkpoint_latest', { time: labels.get(v) ?? '' })
                : labels.get(v)}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="rounded-md p-1.5 text-muted-foreground transition-colors hover:text-foreground"
          aria-label={t('html_artifacts_close')}
          onClick={close}
        >
          <X className="size-4" />
        </button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        <HtmlArtifactPanelBody
          failedLabel={showingOlder && olderFailed ? (labels.get(shownCheckpoint) ?? '') : null}
          viewKey={`${artifactId}:${shownCheckpoint}`}
          html={html}
          title={artifact.title}
          onBackToLatest={() => selectCheckpoint(null)}
        />
      </div>
    </div>
  )
}

function HtmlArtifactPanelLoadError({ resetErrorBoundary }: FallbackProps) {
  const t = useTranslation()
  const close = useHtmlArtifactPanelStore((state) => state.close)
  return (
    <div role="alert" className="flex flex-col gap-3 p-4 text-sm">
      <p className="text-foreground">{t('html_artifacts_load_failed')}</p>
      <div className="flex gap-2">
        <button
          type="button"
          className="flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs transition-colors hover:bg-muted"
          onClick={resetErrorBoundary}
        >
          <RotateCcw className="size-3.5" />
          {t('error_load_retry')}
        </button>
        <button
          type="button"
          className="rounded-md border border-border px-2 py-1 text-xs transition-colors hover:bg-muted"
          onClick={close}
        >
          {t('html_artifacts_close')}
        </button>
      </div>
    </div>
  )
}

/** 開いている HTML の教材を本文の横の欄に出す。開いていなければ何も出さない */
export function HtmlArtifactPanel() {
  const t = useTranslation()
  const artifactId = useHtmlArtifactPanelStore((state) => state.artifactId)
  if (artifactId === null) return null
  return (
    // 読めなかったときも欄の中で知らせ、外の ErrorBoundary まで本文やナビゲーションを倒さない
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <ErrorBoundary
          onReset={reset}
          resetKeys={[artifactId]}
          FallbackComponent={HtmlArtifactPanelLoadError}
        >
          <Suspense
            fallback={<p className="p-4 text-sm text-muted-foreground">{t('common_loading')}</p>}
          >
            <HtmlArtifactPanelContent artifactId={artifactId} />
          </Suspense>
        </ErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  )
}
