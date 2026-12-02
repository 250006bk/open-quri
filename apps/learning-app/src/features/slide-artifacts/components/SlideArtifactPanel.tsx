import { Suspense } from 'react'
import { RotateCcw, X } from 'lucide-react'
import { ErrorBoundary, type FallbackProps } from 'react-error-boundary'
import { QueryErrorResetBoundary } from '@tanstack/react-query'
import { $desktopApi } from '@/lib/desktop-api'
import { useTranslation } from '@/i18n/messages'
import { useUiLocale } from '@/stores/localeStore'
import { checkpointLabels } from '@/lib/checkpoint-label'
import { useSlideArtifactPanelStore } from '../stores/slideArtifactPanelStore'
import { SlideDeck } from './SlideDeck'

function SlideArtifactPanelBody({
  failedLabel,
  markdown,
  slideIndex,
  onSlideIndexChange,
  onBackToLatest,
}: Readonly<{
  failedLabel: string | null
  markdown: string | undefined
  slideIndex: number
  onSlideIndexChange: (index: number) => void
  onBackToLatest: () => void
}>) {
  const t = useTranslation()
  if (failedLabel !== null) {
    return (
      <div role="alert" className="flex flex-col gap-3 text-sm">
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
  if (markdown === undefined) {
    return <p className="text-sm text-muted-foreground">{t('common_loading')}</p>
  }
  return (
    <SlideDeck
      markdown={markdown}
      slideIndex={slideIndex}
      onSlideIndexChange={onSlideIndexChange}
    />
  )
}

function SlideArtifactPanelContent({ artifactId }: Readonly<{ artifactId: string }>) {
  const t = useTranslation()
  const locale = useUiLocale()
  const { checkpoint, slideIndex, setSlideIndex, selectCheckpoint, close } =
    useSlideArtifactPanelStore()
  const { data: deck } = $desktopApi.useSuspenseQuery('get', '/v1/slide-artifacts/{artifact_id}', {
    params: { path: { artifact_id: artifactId } },
  })
  const shownCheckpoint = checkpoint ?? deck.current_checkpoint
  const showingOlder = shownCheckpoint !== deck.current_checkpoint
  const { data: older, isError: olderFailed } = $desktopApi.useQuery(
    'get',
    '/v1/slide-artifacts/{artifact_id}/checkpoints/{checkpoint}',
    { params: { path: { artifact_id: artifactId, checkpoint: shownCheckpoint } } },
    { enabled: showingOlder }
  )
  const markdown = showingOlder ? older?.markdown : deck.markdown
  // 何回目かではなく、編集した日時を目印にする
  const labels = checkpointLabels(deck.checkpoints, { locale })

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-10 shrink-0 items-center gap-2 border-b border-border px-3">
        <span className="min-w-0 flex-1 truncate text-sm font-medium" title={deck.title}>
          {deck.title}
        </span>
        <select
          aria-label={t('common_checkpoint_select')}
          className="rounded-md border border-border bg-background px-1.5 py-0.5 text-xs"
          value={shownCheckpoint}
          onChange={(event) => {
            const selected = Number(event.target.value)
            selectCheckpoint(selected === deck.current_checkpoint ? null : selected)
          }}
        >
          {deck.checkpoints.map(({ checkpoint: v }) => (
            <option key={v} value={v}>
              {v === deck.current_checkpoint
                ? t('common_checkpoint_latest', { time: labels.get(v) ?? '' })
                : labels.get(v)}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="rounded-md p-1.5 text-muted-foreground transition-colors hover:text-foreground"
          aria-label={t('slide_artifacts_close')}
          onClick={close}
        >
          <X className="size-4" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <SlideArtifactPanelBody
          failedLabel={showingOlder && olderFailed ? (labels.get(shownCheckpoint) ?? '') : null}
          markdown={markdown}
          slideIndex={slideIndex}
          onSlideIndexChange={setSlideIndex}
          onBackToLatest={() => selectCheckpoint(null)}
        />
      </div>
    </div>
  )
}

function SlideArtifactPanelLoadError({ resetErrorBoundary }: FallbackProps) {
  const t = useTranslation()
  const close = useSlideArtifactPanelStore((state) => state.close)
  return (
    <div role="alert" className="flex flex-col gap-3 p-4 text-sm">
      <p className="text-foreground">{t('slide_artifacts_load_failed')}</p>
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
          {t('slide_artifacts_close')}
        </button>
      </div>
    </div>
  )
}

/** 開いているスライドを本文の横の欄に出す。開いていなければ何も出さない */
export function SlideArtifactPanel() {
  const t = useTranslation()
  const artifactId = useSlideArtifactPanelStore((state) => state.artifactId)
  if (artifactId === null) return null
  return (
    // 読めなかったときも欄の中で知らせ、外の ErrorBoundary まで本文やナビゲーションを倒さない
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <ErrorBoundary
          onReset={reset}
          resetKeys={[artifactId]}
          FallbackComponent={SlideArtifactPanelLoadError}
        >
          <Suspense
            fallback={<p className="p-4 text-sm text-muted-foreground">{t('common_loading')}</p>}
          >
            <SlideArtifactPanelContent artifactId={artifactId} />
          </Suspense>
        </ErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  )
}
