import type { Locale } from '@/stores/localeStore'

export type DisplaySettings = {
  theme: 'light' | 'dark'
  locale: Locale
  locales: { code: Locale; label: string }[]
}

export type DisplayChange =
  | { kind: 'theme'; theme: DisplaySettings['theme'] }
  | { kind: 'locale'; locale: Locale }

declare global {
  interface Window {
    /** デスクトップ版の preload が公開する口（apps/desktop/src/types/learning-app-bridge.d.ts と同じ形）。Electron の外で開いたときはない */
    quriDesktop?: {
      openSettings(): Promise<void>
      themeChanged(theme: DisplaySettings['theme']): Promise<void>
      /** 設定画面から頼まれるたびに呼ぶ。change が null なら今の設定だけを返す。返した関数で外す */
      serveDisplaySettings(
        handle: (change: DisplayChange | null) => Promise<DisplaySettings>
      ): () => void
    }
  }
}
