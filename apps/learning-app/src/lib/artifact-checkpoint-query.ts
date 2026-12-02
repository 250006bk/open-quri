import {
  useQuery,
  useSuspenseQuery,
  type QueryFunction,
  type QueryKey,
} from '@tanstack/react-query'
import { checkpointLabels } from '@/lib/checkpoint-label'
import { useUiLocale } from '@/stores/localeStore'

type Checkpoint = Readonly<{ checkpoint: number; created_at: string }>
type Options<T, K extends QueryKey> = Readonly<{ queryKey: K; queryFn: QueryFunction<T, K> }>

/** 本文の横の欄に出す教材と、選んだチェックポイントの原稿と、選択肢の名前を返す。前のチェックポイントは選んだときだけ読む */
export function useArtifactCheckpoint<
  Artifact extends Readonly<{ current_checkpoint: number; checkpoints: readonly Checkpoint[] }>,
  Older,
  LatestKey extends QueryKey,
  OlderKey extends QueryKey,
>(
  checkpoint: number | null,
  latest: Options<Artifact, LatestKey>,
  older: (checkpoint: number) => Options<Older, OlderKey>,
  sourceOf: (data: Artifact | Older) => string
) {
  const { data: artifact } = useSuspenseQuery(latest)
  const locale = useUiLocale()
  // 何回目かではなく、編集した日時を目印にする
  const labels = checkpointLabels(artifact.checkpoints, { locale })
  const shownCheckpoint = checkpoint ?? artifact.current_checkpoint
  const showingOlder = shownCheckpoint !== artifact.current_checkpoint
  const { data: olderData, isError } = useQuery({
    ...older(shownCheckpoint),
    enabled: showingOlder,
  })
  const shown = showingOlder ? olderData : artifact
  return {
    artifact,
    checkpoints: artifact.checkpoints.map(({ checkpoint }) => ({
      checkpoint,
      label: labels.get(checkpoint) ?? '',
    })),
    shownCheckpoint,
    olderFailed: showingOlder && isError,
    source: shown === undefined ? undefined : sourceOf(shown),
  }
}
