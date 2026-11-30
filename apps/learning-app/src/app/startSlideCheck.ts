import '@/index.css'
import { checkSlides } from '@/features/slides'

declare global {
  interface Window {
    /** デスクトップ版の検査の窓の preload が公開する口。原稿は IPC で届き、checkSlides で描いて測る */
    quriSlideCheckHost?: { register(check: typeof checkSlides): void }
  }
}

/** スライドの検査だけをする窓として起動する（画面は描かず、ログインも API も使わない） */
export function startSlideCheck(): void {
  window.quriSlideCheckHost?.register(checkSlides)
}
