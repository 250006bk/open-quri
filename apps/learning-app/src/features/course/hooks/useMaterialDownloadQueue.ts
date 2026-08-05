import { useCallback, useEffect, useRef, useState } from 'react'
import { useClient } from '@/lib/api-context'
import { trackEvent, type ScreenName } from '@/lib/analytics'

/** 教材 1 件のダウンロード進行状態 */
export type MaterialDownloadState = 'idle' | 'queued' | 'downloading' | 'done' | 'error'

/** ダウンロード対象。待ち行列の表示と計測に必要な分だけ受け取る */
export type DownloadTarget = {
  id: string
  title: string
}

/**
 * 1 回の実行（処理役が動き出してから行列が空になるまで）の集計。
 *
 * カードごとの状態（`downloadStates`）とは役割が違う。あちらは失敗した資料の
 * 再試行導線を残すため error を保持し続けるので、**そこから進捗を数えると
 * 前の実行の失敗が次の実行に混ざる**。進捗の表示はこの集計だけを見る。
 */
export type MaterialDownloadRun = {
  /** この実行で処理する総数。中止で捨てた分は含まない */
  total: number
  done: number
  failed: number
  /** 中止で捨てた件数 */
  stopped: number
  /** まだ処理役が動いているか */
  running: boolean
}

const EMPTY_RUN: MaterialDownloadRun = {
  total: 0,
  done: 0,
  failed: 0,
  stopped: 0,
  running: false,
}

/** 完了表示（チェック）を残す時間。過ぎたら idle に戻す */
const DONE_RESET_MS = 5000

/**
 * 押した順に 1 件ずつダウンロードする待ち行列。
 *
 * 教材一覧 API は取得 URL を返さないため、1 件ごとに教材詳細を引いて
 * 署名付き URL（`Content-Disposition: attachment` 付き）を取り直してから保存する。
 *
 * **同時には決して走らせない。** 走っている間に押されたものは行列の末尾に積むだけで、
 * 処理役（drain）は常に 1 つ。そのためカードのボタンを連打しても、一括ボタンで
 * まとめて積んでも、動きは「押した順に 1 件ずつ」で同じになる。
 * 署名付き URL の取得が同時に何本も飛ばないので、サーバ側の負荷も増えない。
 *
 * なお実ファイルの転送は S3 からブラウザへ直接行われ、**転送の完了はブラウザ側の
 * 管轄で観測できない**。ここで順番を保証しているのは「URL の取得と保存の開始」まで。
 *
 * 画面を離れたとき（アンマウント時）は、まだ始まっていない順番待ちを捨てる。
 * 処理中の 1 件だけは最後まで進み、その保存は起動される。
 */
export function useMaterialDownloadQueue(context: {
  /** 計測用の画面名 */
  screenName: ScreenName
  courseSlug?: string
  lectureSlug?: string
}) {
  const client = useClient()
  const [downloadStates, setDownloadStates] = useState<Record<string, MaterialDownloadState>>({})
  const [downloadRun, setDownloadRun] = useState<MaterialDownloadRun | null>(null)

  /** 集計は drain の途中から同期的に足すので ref を正とし、表示用に state へ写す */
  const runRef = useRef<MaterialDownloadRun | null>(null)
  const writeRun = useCallback((next: MaterialDownloadRun | null) => {
    runRef.current = next
    setDownloadRun(next)
  }, [])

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
        // status と本文を捨てると、あとから 403（配布不可）/ 404 / 500 / 認証切れ /
        // 200 だが content_url が無い、を区別できなくなる。cause に載せて持ち回る。
        // なお openapi-fetch は本文が空の 500 で error に空文字を返す（falsy）ため、
        // ここの判定を `if (error)` だけに単純化すると 500 が成功として通ってしまう
        throw new Error(`content_url を取得できませんでした: ${target.id}`, {
          cause: { status: response?.status, detail: error },
        })
      }
      // 署名付き URL は毎回取り直す（有効期限があるためキャッシュしない）。
      // 保存になるか表示になるかは URL の Content-Disposition が決める
      // （content_url は S3 のクロスオリジン URL なので download 属性は無視される）。
      const anchor = document.createElement('a')
      anchor.href = String(data.content_url)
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
        } catch (cause) {
          // 1 件失敗しても行列は止めない。失敗した資料だけ再試行できる状態で残す。
          // 画面には「失敗・再試行できる」ことだけを出すので、原因は握り潰さず開発者向けに残す
          console.error('教材のダウンロードに失敗しました', { materialId: target.id, cause })
          setDownloadStates((prev) => ({ ...prev, [target.id]: 'error' }))
          writeRun({ ...(runRef.current ?? EMPTY_RUN), failed: (runRef.current?.failed ?? 0) + 1 })
        } finally {
          queueRef.current.shift()
          pendingIdsRef.current.delete(target.id)
        }

        if (started) {
          setDownloadStates((prev) => ({ ...prev, [target.id]: 'done' }))
          writeRun({ ...(runRef.current ?? EMPTY_RUN), done: (runRef.current?.done ?? 0) + 1 })
          // 計測は保存を起動したあとに行う。ここで投げても保存自体は始まっているので、
          // 上の catch に含めて「失敗」扱いにすると、利用者に二重取得を促してしまう
          try {
            const { screenName, courseSlug, lectureSlug } = contextRef.current
            trackEvent('material_download', {
              screen_name: screenName,
              material_id: target.id,
              material_title: target.title,
              ...(courseSlug ? { course_slug: courseSlug } : {}),
              ...(lectureSlug ? { lecture_slug: lectureSlug } : {}),
            })
          } catch (cause) {
            console.error('material_download の計測に失敗しました', {
              materialId: target.id,
              cause,
            })
          }
        }
      }
    } finally {
      drainingRef.current = false
      // 画面を離れたあとは表示する相手がいない。ここで張り直すと、片付ける者のいない
      // タイマーが 5 秒残る（アンマウント時の clearTimeout はもう走り終えている）
      if (!unmountedRef.current) {
        writeRun({ ...(runRef.current ?? EMPTY_RUN), running: false })
        // 成功した分の表示だけ少し置いてから消す。失敗は再試行を促すため残す。
        // 進捗行は一過性の通知なので、実行の集計ごと畳む（失敗はカード側に残るので気づける）
        if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
        resetTimerRef.current = setTimeout(() => {
          setDownloadStates((prev) =>
            Object.fromEntries(Object.entries(prev).filter(([, s]) => s === 'error'))
          )
          writeRun(null)
        }, DONE_RESET_MS)
      }
    }
  }, [downloadOne, writeRun])

  const downloadMaterials = useCallback(
    (targets: DownloadTarget[]) => {
      const fresh = targets.filter((m) => !pendingIdsRef.current.has(m.id))
      if (fresh.length === 0) return
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
      // 処理役が止まっているならここから新しい実行が始まる。前の実行の集計は引き継がない。
      // 動いているなら同じ行列に合流するので、同じ実行の総数に足す
      const base = drainingRef.current ? (runRef.current ?? EMPTY_RUN) : EMPTY_RUN
      writeRun({ ...base, total: base.total + fresh.length, running: true })
      fresh.forEach((m) => pendingIdsRef.current.add(m.id))
      queueRef.current.push(...fresh)
      setDownloadStates((prev) => ({
        ...prev,
        ...Object.fromEntries(fresh.map((m) => [m.id, 'queued' as MaterialDownloadState])),
      }))
      void drain()
    },
    [drain, writeRun]
  )

  /** 未処理の待ち行列を捨てる。処理中の 1 件は最後まで進む */
  const stopDownload = useCallback(() => {
    // 押した瞬間に行列から同期的に抜く。フラグを立てて drain 側で遅延処理する形にすると、
    // 処理中の 1 件が終わる前に別のダウンロードが開始された場合にフラグが上書きされ、
    // 中止したはずの資料が続行されてしまう
    const dropped = queueRef.current.splice(drainingRef.current ? 1 : 0)
    if (dropped.length === 0) return
    dropped.forEach((m) => pendingIdsRef.current.delete(m.id))
    setDownloadStates((prev) => {
      const next = { ...prev }
      dropped.forEach((m) => delete next[m.id])
      return next
    })
    // 捨てた件数を残さないと、中止したのか最初からその件数だったのかを画面が区別できない
    if (runRef.current) {
      writeRun({
        ...runRef.current,
        total: runRef.current.total - dropped.length,
        stopped: runRef.current.stopped + dropped.length,
      })
    }
  }, [writeRun])

  // 画面を離れたら、まだ始まっていない順番待ちを捨て、完了表示のタイマーも片付ける。
  // 中止も進捗も見えない画面の裏で保存が続くのを避け、戻ってきて押し直したときに
  // 旧インスタンスの残りと二重に走ることも防ぐ（処理中の 1 件だけは最後まで進む）
  useEffect(() => {
    return () => {
      unmountedRef.current = true
      stopDownload()
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
    }
  }, [stopDownload])

  return { downloadStates, downloadRun, downloadMaterials, stopDownload }
}
