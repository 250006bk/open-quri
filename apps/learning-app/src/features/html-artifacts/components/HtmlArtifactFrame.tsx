import { useEffect, useMemo, useRef } from 'react'
import { buildFrameDocument } from '../frame-document'
import { readFrameMessage, type ArtifactResult } from '../frame-message'

type HtmlArtifactFrameProps = {
  html: string
  title: string
  /** 教材が quri.report で知らせた結果（形を確かめたもの） */
  onReport: (result: ArtifactResult) => void
}

/** 教材を描く枠。allow-same-origin がないので教材は opaque origin で動き、アプリの画面・保存したデータ・API に触れない。枠が外の URL へ移るのを止めるのはデスクトップ版のメインプロセス（apps/desktop の subframes.ts）なので、ほかの環境でそのまま使わない */
export function HtmlArtifactFrame({ html, title, onReport }: Readonly<HtmlArtifactFrameProps>) {
  const ref = useRef<HTMLIFrameElement>(null)
  // quri.report のたびに親が描き直すので、数十 KB になり得る文書を毎回組み直さない
  const srcDoc = useMemo(() => buildFrameDocument(html, { check: false }), [html])

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      // 囲った枠は opaque origin なので origin は 'null'。自分の枠の contentWindow から届いたものだけを受け取る（contentWindow がなければ何も受け取らない）
      const frameWindow = ref.current?.contentWindow
      if (!frameWindow || event.origin !== 'null' || event.source !== frameWindow) return
      const message = readFrameMessage(event.data)
      if (message?.type === 'report') onReport(message.result)
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [onReport])

  return (
    <iframe
      ref={ref}
      title={title}
      sandbox="allow-scripts"
      srcDoc={srcDoc}
      // 教材のページは明るい背景を前提に書かれるので、テーマによらず白で描く
      className="size-full border-0 bg-white"
    />
  )
}
