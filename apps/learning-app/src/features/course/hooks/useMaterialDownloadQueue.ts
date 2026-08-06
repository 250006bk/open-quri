import { useCallback, useEffect, useRef, useState } from 'react'
import { useClient } from '@/lib/api-context'
import { trackEvent, type ScreenName } from '@/lib/analytics'

/** 教材 1 件のダウンロード進行状態 */
export type MaterialDownloadState = 'idle' | 'queued' | 'downloading' | 'done' | 'error'

/** ダウンロード対象。カードの状態表示と計測に必要な分だけ受け取る */
export type DownloadTarget = {
  id: string
  title: string
}

/** 完了表示（チェック）を残す時間。過ぎたら idle に戻す */
const DONE_RESET_MS = 5000

/**
 * 押した順に 1 件ずつダウンロードする待ち行列。
 *
 * 教材一覧 API は取得 URL を返さないため、1 件ごとに教材詳細を引いて
 * 署名付き URL（`Content-Disposition: attachment` 付き）を取り直してから保存する。
 *
 * 同時には決して走らせない。走っている間に押されたものは行列の末尾に積むだけで、
 * 処理役（drain）は常に 1 つ。そのためカードのボタンを連打しても、一括ボタンで
 * まとめて積んでも、動きは「押した順に 1 件ずつ」で同じになる。
 *
 * 進捗表示・中止は持たない。保存が始まった後の進捗や取り消しはブラウザ標準の
 * ダウンロード UI に委ねる（Google Drive 等と同じ整理）。アプリが出すのは
 * カード上の状態（順番待ち / 準備中 / 完了 / 失敗→再試行）だけ。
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
  downloadMaterials: (targets: DownloadTarget[]) => void
} {
  const client = useClient()
  const [downloadStates, setDownloadStates] = useState<Record<string, MaterialDownloadState>>({})

  const queueRef = useRef<DownloadTarget[]>([])
  /** 行列に積まれている / 処理中の ID。二重に積まないための集合 */
  const pendingIdsRef = useRef<Set<string>>(new Set())
  /** 処理役が走っているか。同時実行を防ぐ唯一の門番 */
  const drainingRef = useRef(false)
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** 画面を離れたか。処理中の 1 件は残るので、その後片付けが空振りしないよう見張る */
  const unmountedRef = useRef(false)
  const contextRef = useRef(context)

  // 計測用の値は描画の副作用にしないため effect で同期する
  useEffect(() => {
    contextRef.current = context
  }, [context])

  const downloadOne = useCallback(
    async (target: DownloadTarget) => {
      const { data, error, response } = await client.GET('/v1/materials/{material_id}', {
        params: { path: { material_id: target.id } },
      })
      if (error || !data?.content_url) {
        // status を残さないと 403（配布不可）/ 404 / 500 / 認証切れ / 200 だが
        // content_url が無い、をログから区別できない。
        // なお openapi-fetch は本文が空の 500 で error に空文字を返す（falsy）ため、
        // この判定を `if (error)` だけに単純化すると 500 が成功として通ってしまう
        throw new Error(
          `content_url を取得できませんでした: ${target.id} (status: ${response?.status})`
        )
      }
      // 署名付き URL は毎回取り直す（有効期限があるためキャッシュしない）。
      // 本番のクロスオリジン URL では download 属性は無視され、保存になるかは
      // Content-Disposition が決める。一方 dev/モックの同一オリジン URL には
      // そのヘッダが無く、download 属性だけが「遷移せず保存」を保証する。
      // これを外すとクリックがページ遷移になり、アプリごと（待ち行列ごと）破棄される
      const anchor = document.createElement('a')
      anchor.href = String(data.content_url)
      anchor.download = ''
      anchor.rel = 'noopener'
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
    },
    [client]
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
          // 画面には「失敗・再試行できる」ことだけを出すので、原因は握り潰さず開発者向けに残す
          console.error('教材のダウンロードに失敗しました', err)
          setDownloadStates((prev) => ({ ...prev, [target.id]: 'error' }))
        } finally {
          queueRef.current.shift()
          pendingIdsRef.current.delete(target.id)
        }

        if (started) {
          setDownloadStates((prev) => ({ ...prev, [target.id]: 'done' }))
          // 計測は保存を起動したあと。上の try に含めると、計測の失敗で保存済みの資料が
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
        // 成功した分のチェック表示だけ少し置いてから消す。失敗は再試行を促すため残す
        if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
        resetTimerRef.current = setTimeout(() => {
          setDownloadStates((prev) =>
            Object.fromEntries(Object.entries(prev).filter(([, s]) => s === 'error'))
          )
        }, DONE_RESET_MS)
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
      void drain()
    },
    [drain]
  )

  // 画面を離れたら、まだ始まっていない順番待ちを捨て、完了表示のタイマーも片付ける。
  // 見えない画面の裏で保存が続くのを避け、戻ってきて押し直したときに旧インスタンスの
  // 残りと二重に走ることも防ぐ（処理中の 1 件だけは最後まで進む）
  useEffect(() => {
    // StrictMode はマウント時に「setup → cleanup → setup」を通す。cleanup が立てた
    // アンマウント印を setup で必ず戻さないと、開発時は最初から「離脱済み」扱いになり
    // 完了後の後始末（チェック表示を消すタイマー等）が二度と走らなくなる
    unmountedRef.current = false
    return () => {
      unmountedRef.current = true
      const dropped = queueRef.current.splice(drainingRef.current ? 1 : 0)
      dropped.forEach((m) => pendingIdsRef.current.delete(m.id))
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
    }
  }, [])

  return { downloadStates, downloadMaterials }
}
