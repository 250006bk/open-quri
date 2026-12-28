/** AI への接続（どちらか 1 つ）。chatgpt は ChatGPT のプラン、api_key は OpenAI の API キー */
export type AiConnectionKind = 'chatgpt' | 'api_key'

export type AiStatus = {
  connection: AiConnectionKind | null
  model: string
  storage: 'ok' | 'unreadable' | 'unsaved'
  leftover: boolean
  rejected: AiConnectionKind | null
}

export type SetupStatus = {
  quriSignedIn: boolean
  quriLoginUnreadable: boolean
  ai: AiStatus
  folders: string[]
}

export type DisplaySettings = {
  theme: 'light' | 'dark'
  locale: string
  locales: { code: string; label: string }[]
}

export type DisplayChange =
  | { kind: 'theme'; theme: DisplaySettings['theme'] }
  | { kind: 'locale'; locale: string }

/** デスクトップアプリの preload が、準備画面と設定画面だけに公開する口（値の意味は、同じ形の apps/desktop/src/types/desktop-bridge.d.ts にある） */
export type DesktopBridge = {
  status(): Promise<SetupStatus>
  quriLogin(): Promise<void>
  copyQuriLoginUrl(): Promise<void>
  quriLogout(): Promise<void>
  chatgptLogin(): Promise<void>
  copyChatgptLoginUrl(): Promise<void>
  connectApiKey(apiKey: string): Promise<void>
  disconnectAi(): Promise<void>
  deleteAiLeftover(): Promise<void>
  addFolder(): Promise<void>
  removeFolder(path: string): Promise<void>
  displaySettings(): Promise<DisplaySettings>
  changeDisplay(change: DisplayChange): Promise<DisplaySettings>
  openApp(): Promise<void>
  closeSettings(): Promise<void>
  onSettingsOpened(callback: () => void): void
  onQuriCode(callback: (code: string, url: string) => void): void
  onChatgptUrl(callback: (url: string) => void): void
}

declare global {
  interface Window {
    desktop: DesktopBridge
  }
}
