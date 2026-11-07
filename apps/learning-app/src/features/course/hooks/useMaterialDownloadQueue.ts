import { useCallback, useEffect, useRef, useState } from 'react'
import { useClient } from '@/lib/api-context'
import { trackEvent, type ScreenName } from '@/lib/analytics'
import { createZipArchive, type ZipArchiveEntry } from '@/lib/createZipArchive'
import { readLimitedResponse, ResponseTooLargeError } from '@/lib/readLimitedResponse'
import { archiveFileName, materialDownloadFileName } from '@/lib/material-document'

/**
 * 教材 1 件のダウンロード進行状態。
 * `started` は「ブラウザに保存を渡した」であって「保存が終わった」ではない
 * （保存を渡した後の完了・中止・失敗は JS からは観測できない）。
 */
export type MaterialDownloadState = 'idle' | 'queued' | 'downloading' | 'started' | 'error'

/**
 * 失敗の理由の分類。
 * unavailable = 自動再試行しない失敗（4xx）。
 * network = 通信系の失敗（ネットワーク断・5xx）。
 */
export type MaterialDownloadErrorReason = 'unavailable' | 'network'

/**
 * 一括処理の待機状態と結果。
 * fetch = 全件取得失敗。
 * archive = ZIP作成・保存起動時の失敗。
 * too_large = ZIPにまとめる教材の合計読み込みサイズが上限を超えた失敗。
 */
export type ArchiveDownloadState =
  | { phase: 'downloading' }
  | { phase: 'creating_zip' }
  | { phase: 'started'; failedIds: string[] }
  | { phase: 'error'; reason: 'too_large' | 'archive' | 'fetch'; failedIds: string[] }

type DownloadTarget = {
  id: string
  title: string
  /**
   * 一覧に表示しているドキュメントの ID。指定があればその版を取得し、言語設定の変更で
   * 通常閲覧の解決先が変わっていても、表示中の版とは別のファイルを保存しない。
   * ドキュメントを返さない旧サーバーの一覧では未指定で、従来どおり教材詳細から取得する。
   */
  documentId?: string | null
  fileType?: string | null
}

/** 保存を起動するために取得した、ダウンロード元と保存名 */
type DownloadSource = {
  contentUrl: string
  fileName: string
  fileType: string | null
}

type DownloadContext = {
  /** 計測用の画面名 */
  screenName: ScreenName
  courseSlug?: string
  lectureSlug?: string
  courseTitle: string
  lectureTitle: string
}

/** 投入時点の講義を持ち回る。処理中に別の講義へ移っても計測が混ざらないため */
type SingleQueueEntry = {
  kind: 'single'
  target: DownloadTarget
  context: DownloadContext
}

type ArchiveQueueEntry = {
  kind: 'archive'
  targets: DownloadTarget[]
  context: DownloadContext
}

type QueueEntry = SingleQueueEntry | ArchiveQueueEntry

const STARTED_RESET_MS = 5000
const ARCHIVE_URL_REVOKE_MS = 60_000
const MAX_ARCHIVE_INPUT_BYTES = 100_000_000

function trackMaterialDownload(target: DownloadTarget, context: DownloadContext) {
  trackEvent('material_download', {
    screen_name: context.screenName,
    material_id: target.id,
    material_title: target.title,
    ...(context.courseSlug ? { course_slug: context.courseSlug } : {}),
    ...(context.lectureSlug ? { lecture_slug: context.lectureSlug } : {}),
  })
}

async function retryDownload<T>(operation: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  try {
    return await operation()
  } catch (err) {
    signal?.throwIfAborted()
    if (err instanceof ResponseTooLargeError) throw err
    // 一時的な失敗（ネットワーク断・5xx）は1回再試行する。4xxと容量超過は再試行しない。
    const status = (err as { status?: number }).status
    if (status !== undefined && status < 500) throw err
    return operation()
  }
}

async function fetchArchiveFile(url: string, maxBytes: number, signal: AbortSignal) {
  return retryDownload(async () => {
    const response = await fetch(url, { signal })
    if (!response.ok) {
      throw Object.assign(new Error(`教材ファイルを取得できませんでした (${response.status})`), {
        status: response.status,
      })
    }
    const data = await readLimitedResponse(response, maxBytes, signal)
    signal.throwIfAborted()
    return data
  }, signal)
}

/**
 * 個別ダウンロードとZIP一括ダウンロードを、押した順に処理する待ち行列。
 *
 * 教材一覧 API は取得 URL を返さないため、1 件ごとにドキュメント詳細（旧サーバーでは教材詳細）を引いて署名付き URL を
 * 取り直す（有効期限があるのでキャッシュしない）。
 *
 * 同時には走らせず、処理役（drain）は常に 1 つ。
 * 個別保存では URL の取得とブラウザへの保存起動までを順に行い、
 * 一括保存では各教材の本文取得後、1つのZIPを作って保存を起動する。
 * ブラウザへ渡した後の保存完了・中止・失敗は JS から観測できない。
 */
export function useMaterialDownloadQueue({
  screenName,
  courseSlug,
  lectureSlug,
  courseTitle,
  lectureTitle,
}: DownloadContext): {
  downloadStates: Record<string, MaterialDownloadState>
  /** 失敗した教材 ID → 理由。error 状態のカードのホバー表示に使う */
  downloadErrorReasons: Record<string, MaterialDownloadErrorReason>
  archiveDownload: ArchiveDownloadState | null
  downloadMaterials: (targets: DownloadTarget[]) => void
  downloadMaterialsAsArchive: (targets: DownloadTarget[]) => void
} {
  const client = useClient()
  const [downloadStates, setDownloadStates] = useState<Record<string, MaterialDownloadState>>({})
  const [downloadErrorReasons, setDownloadErrorReasons] = useState<
    Record<string, MaterialDownloadErrorReason>
  >({})
  const [archiveDownload, setArchiveDownload] = useState<ArchiveDownloadState | null>(null)

  const queueRef = useRef<QueueEntry[]>([])
  const archiveEntryRef = useRef<ArchiveQueueEntry | null>(null)
  const drainingRef = useRef(false)
  const archiveControllerRef = useRef<AbortController | null>(null)
  const resetTimersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  /** 処理中の 1 件の完了処理は画面を離れた後にも走るため、そこで表示を触らないための見張り */
  const detachedRef = useRef(false)
  const contextRef = useRef<DownloadContext>({
    screenName,
    courseSlug,
    lectureSlug,
    courseTitle,
    lectureTitle,
  })

  // 計測とZIP名に使う講義情報は、描画の副作用にしないためeffectで同期する。
  useEffect(() => {
    contextRef.current = { screenName, courseSlug, lectureSlug, courseTitle, lectureTitle }
  }, [screenName, courseSlug, lectureSlug, courseTitle, lectureTitle])

  const markDownloadErrors = useCallback(
    (targets: DownloadTarget[], reason: MaterialDownloadErrorReason) => {
      setDownloadStates((prev) => ({
        ...prev,
        ...Object.fromEntries(targets.map((target) => [target.id, 'error'])),
      }))
      setDownloadErrorReasons((prev) => ({
        ...prev,
        ...Object.fromEntries(targets.map((target) => [target.id, reason])),
      }))
    },
    []
  )

  const fetchSource = useCallback(
    async (target: DownloadTarget, signal?: AbortSignal): Promise<DownloadSource> => {
      const { data, error, response } = target.documentId
        ? await client.GET('/v1/documents/{document_id}', {
            params: { path: { document_id: target.documentId } },
            signal,
          })
        : await client.GET('/v1/materials/{material_id}', {
            params: { path: { material_id: target.id } },
            signal,
          })
      signal?.throwIfAborted()
      if (error || !data?.content_url) {
        // openapi-fetch は本文が空の 500 で error に空文字（falsy）を返すため、
        // `if (error)` だけに単純化すると 500 が成功として通ってしまう。
        // status は retryDownload の再試行可否判定に要る
        throw Object.assign(
          new Error(
            `content_url を取得できませんでした: ${target.id} (status: ${response?.status})`
          ),
          { status: response?.status }
        )
      }
      const fileType = data.file_type ?? target.fileType ?? null
      // 保存名は取得できた版のタイトル・種別から決める（保存するファイルと名前を一致させる）
      return {
        contentUrl: String(data.content_url),
        fileName: materialDownloadFileName(data.title, fileType),
        fileType,
      }
    },
    [client]
  )

  const downloadOne = useCallback(
    async (target: DownloadTarget) => {
      const content = await retryDownload(() => fetchSource(target))
      // dev/モックの同一オリジン URL には Content-Disposition が無く、download 属性だけが
      // 「遷移せず保存」を保証する。外すとクリックがページ遷移になり待ち行列ごと破棄される
      const anchor = document.createElement('a')
      anchor.href = content.contentUrl
      anchor.download = content.fileName
      anchor.rel = 'noopener'
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
    },
    [fetchSource]
  )

  const downloadArchive = useCallback(
    async (entry: ArchiveQueueEntry, signal: AbortSignal) => {
      const { targets, context } = entry
      const entries: ZipArchiveEntry[] = []
      const successfulTargets: DownloadTarget[] = []
      const failedIds: string[] = []
      const usedNames = new Set<string>()
      let totalBytes = 0
      const updateArchive = (next: ArchiveDownloadState) => {
        setArchiveDownload((prev) =>
          !signal.aborted && archiveEntryRef.current === entry ? next : prev
        )
      }

      for (const target of targets) {
        signal.throwIfAborted()
        try {
          const content = await retryDownload(() => fetchSource(target, signal), signal)
          const data = await fetchArchiveFile(
            content.contentUrl,
            MAX_ARCHIVE_INPUT_BYTES - totalBytes,
            signal
          )
          entries.push({
            name: archiveFileName(
              content.fileName || materialDownloadFileName('material', content.fileType),
              usedNames
            ),
            data,
          })
          successfulTargets.push(target)
          totalBytes += data.byteLength
        } catch (err) {
          signal.throwIfAborted()
          if (err instanceof ResponseTooLargeError) {
            console.error('教材の一括ダウンロードが容量上限を超えました', err)
            updateArchive({
              phase: 'error',
              reason: 'too_large',
              failedIds: targets.map((target) => target.id),
            })
            return []
          }
          console.error('教材の一括ダウンロードに失敗しました', err)
          failedIds.push(target.id)
        }
      }

      if (entries.length > 0) {
        try {
          signal.throwIfAborted()
          updateArchive({ phase: 'creating_zip' })
          const archive = await createZipArchive(entries, signal)
          signal.throwIfAborted()
          const objectUrl = URL.createObjectURL(archive)
          const anchor = document.createElement('a')
          anchor.href = objectUrl
          anchor.download = archiveFileName(`${context.courseTitle}_${context.lectureTitle}.zip`)
          document.body.appendChild(anchor)
          try {
            anchor.click()
            updateArchive({ phase: 'started', failedIds })
          } finally {
            anchor.remove()
            setTimeout(() => URL.revokeObjectURL(objectUrl), ARCHIVE_URL_REVOKE_MS)
          }
        } catch (err) {
          signal.throwIfAborted()
          console.error('教材のZIPを保存できませんでした', err)
          updateArchive({
            phase: 'error',
            reason: 'archive',
            failedIds: targets.map((target) => target.id),
          })
          return []
        }
      } else {
        updateArchive({ phase: 'error', reason: 'fetch', failedIds })
      }
      return successfulTargets
    },
    [fetchSource]
  )

  const drain = useCallback(async () => {
    if (drainingRef.current) return
    drainingRef.current = true
    try {
      // 個別保存とZIP生成を並走させず、押した順に1つの処理だけを実行する。
      while (queueRef.current.length > 0) {
        const entry = queueRef.current[0]!
        if (entry.kind === 'archive') {
          const controller = new AbortController()
          archiveControllerRef.current = controller
          archiveEntryRef.current = entry
          setArchiveDownload({ phase: 'downloading' })
          let startedTargets: DownloadTarget[] = []
          try {
            startedTargets = await downloadArchive(entry, controller.signal)
          } catch (err) {
            if (!controller.signal.aborted) throw err
          } finally {
            archiveControllerRef.current = null
            queueRef.current.shift()
          }
          if (controller.signal.aborted) {
            continue
          }
          for (const target of startedTargets) {
            trackMaterialDownload(target, entry.context)
          }
          continue
        }

        const queuedArchive = queueRef.current.find((pending) => pending.kind === 'archive')
        if (queuedArchive && archiveEntryRef.current !== queuedArchive) {
          archiveEntryRef.current = queuedArchive
          setArchiveDownload({ phase: 'downloading' })
        }

        const { target, context } = entry
        setDownloadStates((prev) => ({ ...prev, [target.id]: 'downloading' }))
        let started = false
        try {
          await downloadOne(target)
          started = true
        } catch (err) {
          // 1 件失敗しても行列は止めない。失敗した資料だけ再試行できる状態で残す
          console.error('教材のダウンロードに失敗しました', err)
          const status = (err as { status?: number }).status
          const reason: MaterialDownloadErrorReason =
            status !== undefined && status < 500 ? 'unavailable' : 'network'
          markDownloadErrors([target], reason)
        } finally {
          queueRef.current.shift()
        }

        if (started) {
          setDownloadStates((prev) => ({ ...prev, [target.id]: 'started' }))
          // ZIPや後続教材を待たず、各教材の保存起動から5秒で表示を片付ける。
          // 離脱後はcleanup済みなので、片付ける者のいないタイマーを張らない。
          if (!detachedRef.current) {
            clearTimeout(resetTimersRef.current.get(target.id))
            resetTimersRef.current.set(
              target.id,
              setTimeout(() => {
                resetTimersRef.current.delete(target.id)
                setDownloadStates((prev) =>
                  Object.fromEntries(
                    Object.entries(prev).filter(
                      ([id, state]) => id !== target.id || state !== 'started'
                    )
                  )
                )
              }, STARTED_RESET_MS)
            )
          }
          // 計測を上の try に含めると、計測の失敗で起動済みの資料が「失敗」表示になり、
          // 利用者に二重取得を促してしまう
          trackMaterialDownload(target, context)
        }
      }
    } finally {
      drainingRef.current = false
    }
  }, [downloadArchive, downloadOne, markDownloadErrors])

  const enqueueDownloads = useCallback(
    (targets: DownloadTarget[], kind: QueueEntry['kind']) => {
      const seenIds = new Set(
        kind === 'single'
          ? queueRef.current.flatMap((entry) =>
              entry.kind === 'single' ? [entry.target.id] : entry.targets.map((target) => target.id)
            )
          : []
      )
      const fresh = targets.filter((m) => {
        if (seenIds.has(m.id)) return false
        seenIds.add(m.id)
        return true
      })
      if (fresh.length === 0) return
      const context = contextRef.current
      const entries: QueueEntry[] =
        kind === 'archive'
          ? [{ kind, targets: fresh, context }]
          : fresh.map((target) => ({ kind, target, context }))
      queueRef.current.push(...entries)
      const archiveEntry = entries.find((entry) => entry.kind === 'archive')
      if (
        archiveEntry &&
        (!archiveEntryRef.current || !queueRef.current.includes(archiveEntryRef.current))
      ) {
        archiveEntryRef.current = archiveEntry
        setArchiveDownload({ phase: 'downloading' })
      }
      if (kind === 'single') {
        setDownloadStates((prev) => ({
          ...prev,
          ...Object.fromEntries(fresh.map((m) => [m.id, 'queued' as MaterialDownloadState])),
        }))
        // 押し直した資料の古い失敗理由は消す（順番待ちに戻った時点で過去の話になる）
        setDownloadErrorReasons((prev) => {
          const next = { ...prev }
          fresh.forEach((m) => delete next[m.id])
          return next
        })
      }
      void drain()
    },
    [drain]
  )

  const downloadMaterials = useCallback(
    (targets: DownloadTarget[]) => enqueueDownloads(targets, 'single'),
    [enqueueDownloads]
  )

  const downloadMaterialsAsArchive = useCallback(
    (targets: DownloadTarget[]) => enqueueDownloads(targets, 'archive'),
    [enqueueDownloads]
  )

  // cleanup 時点の最新の行列を捨てたいので関数に切り出す（cleanup 内で直接 ref.current を
  // 読むと exhaustive-deps が警告するが、ここでは「変わっている」ことが望む動作）
  const dropPendingQueue = useCallback(() => {
    const dropped = queueRef.current.splice(drainingRef.current ? 1 : 0)
    if (dropped.length === 0) return
    const droppedSingleIds = new Set(
      dropped.filter((entry) => entry.kind === 'single').map((entry) => entry.target.id)
    )
    // 捨てた分の「順番待ち」を残すと、押せない見た目のまま再試行できなくなる
    if (droppedSingleIds.size > 0) {
      setDownloadStates((prev) =>
        Object.fromEntries(Object.entries(prev).filter(([id]) => !droppedSingleIds.has(id)))
      )
    }
  }, [])

  // 画面を離れたら順番待ちを捨てる。戻って押し直したとき旧インスタンスの残りと並走させない。
  // 同じインスタンスで講義の slug が変わった場合も順番待ちの破棄とZIPの中止を行うため、
  // slug を依存に含める。
  useEffect(() => {
    // StrictMode の「setup → cleanup → setup」で cleanup が立てた印を戻さないと、
    // 開発時は最初から「離脱済み」扱いになり後始末が二度と走らなくなる
    detachedRef.current = false
    const resetTimers = resetTimersRef.current
    return () => {
      detachedRef.current = true
      archiveControllerRef.current?.abort()
      archiveEntryRef.current = null
      setArchiveDownload(null)
      dropPendingQueue()
      resetTimers.forEach(clearTimeout)
      resetTimers.clear()
    }
  }, [dropPendingQueue, courseSlug, lectureSlug])

  return {
    downloadStates,
    downloadErrorReasons,
    archiveDownload,
    downloadMaterials,
    downloadMaterialsAsArchive,
  }
}
