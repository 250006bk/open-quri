import { useCallback, useEffect, useRef, useState } from 'react'
import { useClient } from '@/lib/api-context'
import { trackEvent, type ScreenName } from '@/lib/analytics'

/**
 * 教材 1 件のダウンロード進行状態。
 *
 * `started` は「ブラウザに保存を渡した」であって「保存が終わった」ではない。
 * 実ファイルの転送はブラウザの管轄で、完了・中止・失敗のいずれも JS からは
 * 観測できないため、アプリが断定できるのは起動したところまでになる。
 * 観測できないことを「済み」として表示しないために、状態名も文言もここで揃える。
 */
export type MaterialDownloadState = 'idle' | 'queued' | 'downloading' | 'started' | 'error'

/**
 * 失敗の理由の分類。ホバーで理由を伝えるための粒度で、
 * unavailable = 再試行しても直らない失敗（配布停止・削除・権限なしなどの 4xx）、
 * network = 自動再試行でも回復しなかった通信系の失敗（ネットワーク断・5xx）
 */
export type MaterialDownloadErrorReason = 'unavailable' | 'network'

/** ダウンロード対象。カードの状態表示と計測に必要な分だけ受け取る（外部利用者はいないため非公開） */
type DownloadTarget = {
  id: string
  title: string
}

/** 起動済み表示を残す時間。過ぎたら idle に戻す */
const STARTED_RESET_MS = 5000

/**
 * 押した順に 1 件ずつダウンロードする待ち行列。
 *
 * 教材一覧 API は取得 URL を返さないため、1 件ごとに教材詳細を引いて
 * 署名付き URL を取り直してから保存する。保存（attachment）になるかは契約上の
 * 保証ではなく、サーバーが URL に付ける Content-Disposition と、下の
 * download 属性に依る（詳細は downloadOne 内のコメント）。
 *
 * 同時には決して走らせない。走っている間に押されたものは行列の末尾に積むだけで、
 * 処理役（drain）は常に 1 つ。そのためカードのボタンを連打しても、一括ボタンで
 * まとめて積んでも、動きは「押した順に 1 件ずつ」で同じになる。
 *
 * 進捗表示・中止は持たない。保存が始まった後の進捗や取り消しはブラウザ標準の
 * ダウンロード UI に委ねる（Google Drive 等と同じ整理）。アプリが出すのは
 * カード上の状態（順番待ち / 準備中 / 起動済み / 失敗→再試行）だけ。
 *
 * なお実ファイルの転送は S3 からブラウザへ直接行われ、転送の完了は観測できない。
 * ここで順番を保証しているのは「URL の取得と保存の開始」まで。
 *
 * 画面を離れたとき（アンマウント時）は、まだ始まっていない順番待ちを捨てる。
 * 処理中の 1 件だけは最後まで進む。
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
  /** 行列に積まれている / 処理中の ID。二重に積まないための集合 */
  const pendingIdsRef = useRef<Set<string>>(new Set())
  /** 処理役が走っているか。同時実行を防ぐ唯一の門番 */
  const drainingRef = useRef(false)
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  /**
   * 画面を離れたか。処理中の 1 件の完了処理はアンマウント後にも走るため、
   * そこで起動済み表示のタイマーを張り直さないための見張り
   */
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
        // status を残さないと 403（配布不可）/ 404 / 500 / 認証切れ / 200 だが
        // content_url が無い、をログから区別できない。
        // なお openapi-fetch は本文が空の 500 で error に空文字を返す（falsy）ため、
        // この判定を `if (error)` だけに単純化すると 500 が成功として通ってしまう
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
        // 一時的な失敗（ネットワーク断 = status なし / 5xx）は 1 回だけ黙って再試行し、
        // 利用者に見せる失敗を減らす。権限・不存在（4xx）や 200 で URL が無いケースは
        // 再試行しても結果が変わらないので即失敗にする
        const status = (err as { status?: number }).status
        if (status !== undefined && status < 500) throw err
        contentUrl = await fetchContentUrl(target)
      }
      // 署名付き URL は毎回取り直す（有効期限があるためキャッシュしない）。
      // 本番のクロスオリジン URL では download 属性は無視され、保存になるかは
      // Content-Disposition が決める。一方 dev/モックの同一オリジン URL には
      // そのヘッダが無く、download 属性だけが「遷移せず保存」を保証する。
      // これを外すとクリックがページ遷移になり、アプリごと（待ち行列ごと）破棄される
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
          // 1 件失敗しても行列は止めない。失敗した資料だけ再試行できる状態で残す。
          // 詳細な原因は開発者向けログに残し、画面にはホバーで分類済みの理由を出す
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
          // ここで分かるのは「ブラウザに保存を渡した」までで、保存が終わったかは観測できない。
          // 実際に保存されたかどうかはブラウザ標準のダウンロード UI が示す
          setDownloadStates((prev) => ({ ...prev, [target.id]: 'started' }))
          // 計測は保存を起動したあと。上の try に含めると、計測の失敗で起動済みの資料が
          // 「失敗」表示になり、利用者に二重取得を促してしまう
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
      // 画面を離れたあとは表示する相手がいない。ここで張り直すと、片付ける者のいない
      // タイマーが 5 秒残る（アンマウント時の clearTimeout はもう走り終えている）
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

  // まだ始まっていない順番待ちを捨てる（処理中の 1 件だけは最後まで進む）。
  // cleanup 時点の最新の行列を捨てたいので、関数に切り出して cleanup から呼ぶ
  // （cleanup 内で直接 ref.current を読むと exhaustive-deps が
  // 「マウント時の値と変わっている」と警告するが、ここではそれが望む動作）
  const dropPendingQueue = useCallback(() => {
    const dropped = queueRef.current.splice(drainingRef.current ? 1 : 0)
    dropped.forEach((m) => pendingIdsRef.current.delete(m.id))
  }, [])

  // 画面を離れたら、まだ始まっていない順番待ちを捨て、起動済み表示のタイマーも片付ける。
  // 見えない画面の裏で保存が続くのを避け、戻ってきて押し直したときに旧インスタンスの
  // 残りと二重に走ることも防ぐ
  useEffect(() => {
    // StrictMode はマウント時に「setup → cleanup → setup」を通す。cleanup が立てた
    // アンマウント印を setup で必ず戻さないと、開発時は最初から「離脱済み」扱いになり
    // 起動後の後始末（起動済み表示を消すタイマー等）が二度と走らなくなる
    unmountedRef.current = false
    return () => {
      unmountedRef.current = true
      dropPendingQueue()
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
    }
  }, [dropPendingQueue])

  return { downloadStates, downloadErrorReasons, downloadMaterials }
}
