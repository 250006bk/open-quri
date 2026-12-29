import type { DesktopBridge, DisplaySettings, SetupStatus } from '@/features/desktop-setup'

const CONNECTED: SetupStatus = {
  quriSignedIn: true,
  quriLoginUnreadable: false,
  ai: { connection: 'chatgpt', model: 'gpt-5', storage: 'ok', leftover: false, rejected: null },
  folders: ['/Users/quri/Documents/機械学習入門', '/Users/quri/Documents/LLM講座の演習'],
}

const NOT_CONNECTED: SetupStatus = { ...CONNECTED, ai: { ...CONNECTED.ai, connection: null } }

export const SETUP_STATUS = {
  chatgpt: CONNECTED,
  apiKey: { ...CONNECTED, ai: { ...CONNECTED.ai, connection: 'api_key' } },
  rejected: { ...NOT_CONNECTED, ai: { ...NOT_CONNECTED.ai, rejected: 'chatgpt' } },
  signedOut: { ...NOT_CONNECTED, quriSignedIn: false },
  signedIn: NOT_CONNECTED,
} satisfies Record<string, SetupStatus>

/** 使えないと断るキー */
export const INVALID_API_KEY = 'sk-invalid'

/** デスクトップアプリの preload の代わり。ブラウザでの承認は来ないので、サインインは待っている状態のままにする */
export function createDesktopBridge(initial: SetupStatus): DesktopBridge {
  const status = structuredClone(initial)
  // ツールバーの外観は、画面を開いたあとに付くので、聞かれたときに読む
  const readDisplay = (): DisplaySettings => ({
    theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
    locale: 'ja',
    locales: [
      { code: 'ja', label: '日本語' },
      { code: 'en', label: 'English' },
    ],
  })
  let display: DisplaySettings | undefined
  const connect = (connection: SetupStatus['ai']['connection']) => {
    status.ai = { ...status.ai, connection, rejected: null }
  }
  let showChatgptUrl: (url: string) => void = () => {}
  let showQuriCode: (code: string, url: string) => void = () => {}
  const waitForBrowser = () => new Promise<void>(() => {})
  const done = () => Promise.resolve()

  return {
    status: () => Promise.resolve(structuredClone(status)),
    quriLogin: () => {
      showQuriCode('QURI-1234', 'https://auth.example.com/device?user_code=QURI-1234')
      return waitForBrowser()
    },
    copyQuriLoginUrl: done,
    quriLogout: done,
    chatgptLogin: () => {
      // 実際の URL は、画面の幅よりずっと長い
      showChatgptUrl(
        `https://auth.example.com/oauth/authorize?client_id=quri-desktop&state=${'0123456789'.repeat(40)}`
      )
      return waitForBrowser()
    },
    copyChatgptLoginUrl: done,
    connectApiKey: (apiKey) => {
      if (apiKey === INVALID_API_KEY) {
        return Promise.reject(
          new Error(
            'API キーが正しくないか、無効になっています。OpenAI の画面でキーを確かめてください。'
          )
        )
      }
      connect('api_key')
      return done()
    },
    disconnectAi: () => {
      connect(null)
      return done()
    },
    deleteAiLeftover: done,
    addFolder: () => {
      status.folders.push(`/Users/quri/Documents/追加したフォルダ${status.folders.length}`)
      return done()
    },
    removeFolder: (path) => {
      status.folders = status.folders.filter((folder) => folder !== path)
      return done()
    },
    displaySettings: () => Promise.resolve(display ?? readDisplay()),
    changeDisplay: (change) => {
      const current = display ?? readDisplay()
      display =
        change.kind === 'theme'
          ? { ...current, theme: change.theme }
          : { ...current, locale: change.locale }
      return Promise.resolve(display)
    },
    openApp: done,
    closeSettings: done,
    onSettingsOpened: () => {},
    onQuriCode: (callback) => {
      showQuriCode = callback
    },
    onChatgptUrl: (callback) => {
      showChatgptUrl = callback
    },
  }
}
