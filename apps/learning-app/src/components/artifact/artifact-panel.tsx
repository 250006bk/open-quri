import { Suspense, type ReactNode } from 'react'
import { RotateCcw, X } from 'lucide-react'
import { ErrorBoundary, useErrorBoundary } from 'react-error-boundary'
import { useTranslation } from '@/i18n/messages'

type CheckpointOption = Readonly<{ checkpoint: number; label: string }>

type CloseProps = Readonly<{ closeLabel: string; onClose: () => void }>

function Loading() {
  const t = useTranslation()
  return <p className="p-4 text-sm text-muted-foreground">{t('common_loading')}</p>
}

function LoadFailed({
  loadFailedLabel,
  closeLabel,
  onClose,
}: CloseProps & Readonly<{ loadFailedLabel: string }>) {
  const t = useTranslation()
  const { resetBoundary } = useErrorBoundary()
  return (
    <div role="alert" className="flex flex-col gap-3 p-4 text-sm">
      <p className="text-foreground">{loadFailedLabel}</p>
      <div className="flex gap-2">
        <button
          type="button"
          className="flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs transition-colors hover:bg-muted"
          onClick={resetBoundary}
        >
          <RotateCcw className="size-3.5" />
          {t('error_load_retry')}
        </button>
        <button
          type="button"
          className="rounded-md border border-border px-2 py-1 text-xs transition-colors hover:bg-muted"
          onClick={onClose}
        >
          {closeLabel}
        </button>
      </div>
    </div>
  )
}

/** 教材を読み込む間と読めなかったときを欄の中に収め、外の ErrorBoundary まで本文やナビゲーションを倒さない */
export function ArtifactPanelBoundary({
  artifactId,
  loadFailedLabel,
  closeLabel,
  onClose,
  onReset,
  children,
}: CloseProps &
  Readonly<{
    artifactId: string
    loadFailedLabel: string
    onReset: () => void
    children: ReactNode
  }>) {
  return (
    <ErrorBoundary
      onReset={onReset}
      resetKeys={[artifactId]}
      fallback={
        <LoadFailed loadFailedLabel={loadFailedLabel} closeLabel={closeLabel} onClose={onClose} />
      }
    >
      <Suspense fallback={<Loading />}>{children}</Suspense>
    </ErrorBoundary>
  )
}

function ArtifactPanelBody({
  failedLabel,
  source,
  onBackToLatest,
  children,
}: Readonly<{
  failedLabel: string | null
  source: string | undefined
  onBackToLatest: () => void
  children: (source: string) => ReactNode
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
  if (source === undefined) return <Loading />
  return children(source)
}

/** 題・チェックポイントの選択・閉じるボタンの見出しと、選んだチェックポイントの原稿を描く本文。原稿は children が描く */
export function ArtifactPanelFrame({
  artifact,
  checkpoints,
  shownCheckpoint,
  olderFailed,
  source,
  closeLabel,
  onClose,
  onSelectCheckpoint,
  children,
}: CloseProps &
  Readonly<{
    artifact: Readonly<{ title: string; current_checkpoint: number }>
    checkpoints: readonly CheckpointOption[]
    shownCheckpoint: number
    olderFailed: boolean
    source: string | undefined
    onSelectCheckpoint: (checkpoint: number | null) => void
    children: (source: string) => ReactNode
  }>) {
  const t = useTranslation()
  const shownLabel = checkpoints.find((c) => c.checkpoint === shownCheckpoint)?.label ?? ''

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
            onSelectCheckpoint(selected === artifact.current_checkpoint ? null : selected)
          }}
        >
          {checkpoints.map(({ checkpoint: v, label }) => (
            <option key={v} value={v}>
              {v === artifact.current_checkpoint
                ? t('common_checkpoint_latest', { time: label })
                : label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="rounded-md p-1.5 text-muted-foreground transition-colors hover:text-foreground"
          aria-label={closeLabel}
          onClick={onClose}
        >
          <X className="size-4" />
        </button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <ArtifactPanelBody
          failedLabel={olderFailed ? shownLabel : null}
          source={source}
          onBackToLatest={() => onSelectCheckpoint(null)}
        >
          {children}
        </ArtifactPanelBody>
      </div>
    </div>
  )
}
