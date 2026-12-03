import { buildFrameDocument } from './frame-document'
import { readFrameMessage, type HtmlCheckReport } from './frame-message'

// 教材が止まらない（無限ループなど）ときも、次の検査を待たせない（枠は別のプロセスで動くので、こちらのタイマーは止まらない）
const CHECK_TIMEOUT_MS = 15_000

// 作り方（バックエンドの html/guide.md）が求める一番狭い幅。狭い幅で収まれば広い幅でははみ出しにくいので、ここで確かめる
const CHECK_WIDTH = 360

/** 教材を表示と同じ囲いで描き、例外・止めた読み込み・はみ出しなどを調べる（生成した教材を直させるため） */
export function checkHtmlArtifact(html: string): Promise<HtmlCheckReport> {
  const iframe = document.createElement('iframe')
  iframe.setAttribute('sandbox', 'allow-scripts')
  // 画面の外の別オリジンの枠は rAF が止まりタイマーも間引かれる（Electron 44 で確認）ので、何も描かない検査用のウィンドウの左上に狭い画面の大きさで置く
  iframe.style.cssText = `position:fixed;left:0;top:0;width:${CHECK_WIDTH}px;height:720px;border:0;pointer-events:none`
  iframe.srcdoc = buildFrameDocument(html, { check: true })

  let onMessage: (event: MessageEvent) => void = () => undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  // 同じ枠からの知らせは送った順に届くので、検査の結果より前に教材の quri.report が届く
  let reported = false
  const report = new Promise<HtmlCheckReport>((resolve, reject) => {
    onMessage = (event) => {
      // 枠が外れて contentWindow が null のとき、送り主のない知らせ（source も null）を通さない
      const frameWindow = iframe.contentWindow
      if (!frameWindow || event.origin !== 'null' || event.source !== frameWindow) return
      const message = readFrameMessage(event.data)
      if (message?.type === 'report') reported = true
      if (message?.type === 'check') resolve({ ...message.report, reported })
    }
    window.addEventListener('message', onMessage)
    timer = setTimeout(
      () => reject(new Error('HTML の教材の検査が時間内に終わりませんでした')),
      CHECK_TIMEOUT_MS
    )
  })
  document.body.append(iframe)
  return report.finally(() => {
    clearTimeout(timer)
    window.removeEventListener('message', onMessage)
    iframe.remove()
  })
}
