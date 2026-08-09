import { useCallback, useEffect, useRef, useState } from 'react'
import { useClient } from '@/lib/api-context'
import { trackEvent, type ScreenName } from '@/lib/analytics'

/**
 * 教材 1 件のダウンロード進行状態。
 * `started` は「ブラウザに保存を渡した」であって「保存が終わった」ではない
 * （転送はブラウザの管轄で、完了・中止・失敗のいずれも JS からは観測できない）。
 */
export type MaterialDownloadState = 'idle' | 'queued' | 'downloading' | 'started' | 'error'

/**
 * 失敗の理由の分類。
 * unavailable = 再試行しても直らない失敗（4xx）、network = 通信系の失敗（ネットワーク断・5xx）
 */
export type MaterialDownloadErrorReason = 'unavailable' | 'network'

type DownloadTarget = {
  id: string
  title: string
}

const STARTED_RESET_MS = 5000

/**
 * 押した順に 1 件ずつダウンロードする待ち行列。
 *
 * 教材一覧 API は取得 URL を返さないため、1 件ごとに教材詳細を引いて署名付き URL を
 * 取り直す（有効期限があるのでキャッシュしない）。
 *
 * 同時には走らせず、処理役（drain）は常に 1 つ。順番を保証しているのは
 * 「URL の取得と保存の起動」までで、転送の完了は観測できない。
 */
export function useMaterialDownloadQueue(context: {
  /** 計測用の画面名 */
  screenName: ScreenName
  courseSlug?: string
  lectureSlug?: string
}): {
  downloadStates: Record<string, MaterialDownloadState>
  /** 失敗した教材 ID → 理由。error 状態のカードのホバー表示に使う */
  downloadErrorReasons: Record<string, MaterialDownloadErrorReason>
  downloadMaterials: (targets: DownloadTarget[]) => void
} {
  const client = useClient()
  const [downloadStates, setDownloadStates] = useState<Record<string, MaterialDownloadState>>({})
  const [downloadErrorReasons, setDownloadErrorReasons] = useState<
    Record<string, MaterialDownloadErrorReason>
  >({})

  const queueRef = useRef<DownloadTarget[]>([])
  const pendingIdsRef = useRef<Set<string>>(new Set())
  const drainingRef = useRef(false)
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** 処理中の 1 件の完了処理はアンマウント後にも走るため、そこで表示を触らないための見張り */
  const unmountedRef = useRef(false)
  const contextRef = useRef(context)

  // 計測用の値は描画の副作用にしないため effect で同期する
  useEffect(() => {
    contextRef.current = context
  }, [context])

  const fetchContentUrl = useCallback(
    async (target: DownloadTarget) => {
      const { data, error, response } = await client.GET('/v1/materials/{material_id}', {
        params: { path: { material_id: target.id } },
      })
      if (error || !data?.content_url) {
        // openapi-fetch は本文が空の 500 で error に空文字（falsy）を返すため、
        // `if (error)` だけに単純化すると 500 が成功として通ってしまう。
        // status は再試行の可否判定（下の downloadOne）に要る
        throw Object.assign(
          new Error(
            `content_url を取得できませんでした: ${target.id} (status: ${response?.status})`
          ),
          { status: response?.status }
        )
      }
      return String(data.content_url)
    },
    [client]
  )

  const downloadOne = useCallback(
    async (target: DownloadTarget) => {
      let contentUrl: string
      try {
        contentUrl = await fetchContentUrl(target)
      } catch (err) {
        // 一時的な失敗（ネットワーク断 = status なし / 5xx）だけ 1 回黙って再試行する。
        // 権限・不存在（4xx）は再試行しても結果が変わらない
        const status = (err as { status?: number }).status
        if (status !== undefined && status < 500) throw err
        contentUrl = await fetchContentUrl(target)
      }
      // dev/モックの同一オリジン URL には Content-Disposition が無く、download 属性だけが
      // 「遷移せず保存」を保証する。外すとクリックがページ遷移になり待ち行列ごと破棄される
      const anchor = document.createElement('a')
      anchor.href = contentUrl
      anchor.download = ''
      anchor.rel = 'noopener'
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
    },
    [fetchContentUrl]
  )

  const drain = useCallback(async () => {
    if (drainingRef.current) return
    drainingRef.current = true
    try {
      while (queueRef.current.length > 0) {
        const target = queueRef.current[0]!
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
          setDownloadStates((prev) => ({ ...prev, [target.id]: 'error' }))
          setDownloadErrorReasons((prev) => ({ ...prev, [target.id]: reason }))
        } finally {
          queueRef.current.shift()
          pendingIdsRef.current.delete(target.id)
        }

        if (started) {
          setDownloadStates((prev) => ({ ...prev, [target.id]: 'started' }))
          // 計測を上の try に含めると、計測の失敗で起動済みの資料が「失敗」表示になり、
          // 利用者に二重取得を促してしまう
          const { screenName, courseSlug, lectureSlug } = contextRef.current
          trackEvent('material_download', {
            screen_name: screenName,
            material_id: target.id,
            material_title: target.title,
            ...(courseSlug ? { course_slug: courseSlug } : {}),
            ...(lectureSlug ? { lecture_slug: lectureSlug } : {}),
          })
        }
      }
    } finally {
      drainingRef.current = false
      // 離脱後に張り直すと、片付ける者のいないタイマーが残る
      // （アンマウント時の clearTimeout はもう走り終えている）
      if (!unmountedRef.current) {
        // 起動できた分の表示だけ少し置いてから消す。失敗は再試行を促すため残す
        if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
        resetTimerRef.current = setTimeout(() => {
          setDownloadStates((prev) =>
            Object.fromEntries(Object.entries(prev).filter(([, s]) => s === 'error'))
          )
        }, STARTED_RESET_MS)
      }
    }
  }, [downloadOne])

  const downloadMaterials = useCallback(
    (targets: DownloadTarget[]) => {
      const fresh = targets.filter((m) => !pendingIdsRef.current.has(m.id))
      if (fresh.length === 0) return
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
      fresh.forEach((m) => pendingIdsRef.current.add(m.id))
      queueRef.current.push(...fresh)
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
      void drain()
    },
    [drain]
  )

  // cleanup 時点の最新の行列を捨てたいので関数に切り出す（cleanup 内で直接 ref.current を
  // 読むと exhaustive-deps が警告するが、ここでは「変わっている」ことが望む動作）
  const dropPendingQueue = useCallback(() => {
    const dropped = queueRef.current.splice(drainingRef.current ? 1 : 0)
    dropped.forEach((m) => pendingIdsRef.current.delete(m.id))
  }, [])

  // 画面を離れたら順番待ちを捨てる。戻って押し直したとき旧インスタンスの残りと並走させない
  useEffect(() => {
    // StrictMode の「setup → cleanup → setup」で cleanup が立てた印を戻さないと、
    // 開発時は最初から「離脱済み」扱いになり後始末が二度と走らなくなる
    unmountedRef.current = false
    return () => {
      unmountedRef.current = true
      dropPendingQueue()
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
    }
  }, [dropPendingQueue])

  return { downloadStates, downloadErrorReasons, downloadMaterials }
}
