import '@/index.css'
import { checkSlides } from '@/features/slide-artifacts'
import { checkHtmlArtifact } from '@/features/html-artifacts'

// 検査用のウィンドウの URL（/?slide-check など）の名前ごとの検査。apps/desktop/src/main/checker.ts の名前と同じ
const CHECKS: Readonly<Record<string, (source: string) => Promise<unknown>>> = {
  'slide-check': checkSlides,
  'html-check': checkHtmlArtifact,
}

declare global {
  interface Window {
    /** デスクトップ版の検査用のウィンドウの preload が公開する口。原稿は IPC で届き、登録した検査で描いて測る */
    quriCheckHost?: { register(check: (source: string) => Promise<unknown>): void }
  }
}

/** 検査用のウィンドウなら、その検査だけを登録して true を返す（画面は描かず、ログインも API も使わない） */
export function startCheck(search: string): boolean {
  const params = new URLSearchParams(search)
  const name = Object.keys(CHECKS).find((key) => params.has(key))
  if (name === undefined) return false
  window.quriCheckHost?.register(CHECKS[name])
  return true
}
