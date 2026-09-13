/**
 * Google Analytics 4 (gtag.js) 読み込み・イベント送信ユーティリティ。
 *
 * 本番ビルド (`import.meta.env.PROD === true`) かつ
 * `VITE_GA_MEASUREMENT_ID` が設定されている場合のみ gtag.js を読み込む。
 * 開発・テスト環境では何も行わない。
 *
 * SPA のページ遷移 (2 回目以降) は GA4 property の Enhanced Measurement
 * (Page views) が `history.pushState` を購読して自動で `page_view` を送信する。
 *
 * 初回 page_view のみ例外: `initAnalytics()` の `config` コマンドは
 * `send_page_view: false` を指定し自動送信を止めている。認証済みユーザーの
 * `external_id` (GA4 `user_id`) が判明する前に初回 page_view が匿名で
 * 送信されてしまう (=以後の同一ユーザーのイベントと名寄せできない) のを防ぐため、
 * `sendInitialPageView()` を ensure-user 完了後 (`AuthApiProvider`) または
 * 未認証時のログイン画面表示時 (`LoginPage`) に明示的に呼び出す。
 *
 * カスタムイベントの送信は必ず `trackEvent()` 経由で行い、
 * 各画面から `window.gtag` を直接呼び出さないこと。
 */

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: Gtag
  }
}

type Gtag = (...args: unknown[]) => void

export const GA_SCRIPT_ID = 'ga-script-loader'

export interface AnalyticsConfig {
  measurementId: string | undefined
  enabled: boolean
}

export function loadAnalyticsConfig(): AnalyticsConfig {
  return {
    measurementId: import.meta.env.VITE_GA_MEASUREMENT_ID,
    enabled: import.meta.env.PROD,
  }
}

export function initAnalytics(config: AnalyticsConfig = loadAnalyticsConfig()): void {
  if (!config.enabled || !config.measurementId) return
  if (document.getElementById(GA_SCRIPT_ID)) return

  const script = document.createElement('script')
  script.id = GA_SCRIPT_ID
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${config.measurementId}`
  document.head.appendChild(script)

  window.dataLayer = window.dataLayer ?? []
  // gtag.js は dataLayer の entry が `Arguments` のときだけ gtag command として処理し、
  // 通常の Array を push すると無視して /g/collect を送信しない。
  // Google 公式スニペット (`function gtag(){dataLayer.push(arguments);}`) と同じ形を守ること。
  const gtag: Gtag = function () {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer?.push(arguments)
  }
  window.gtag = gtag

  gtag('js', new Date())
  // send_page_view: false — 初回 page_view の自動送信を止め、sendInitialPageView() で
  // 明示的に送る (user_id 判明後に送れるようにするため。ファイル冒頭コメント参照)
  gtag('config', config.measurementId, { send_page_view: false })
}

/**
 * 初回 page_view を明示的に送信する。
 *
 * - 本番環境かつ Measurement ID 設定済みかつ `window.gtag` 初期化済みの場合のみ送信する
 * - 非本番環境・ID 未設定・未初期化時は no-op（エラーも発生しない）
 * - 認証済みユーザーの場合は `setAnalyticsUserId()` を先に呼んでおくことで、この
 *   page_view にも `user_id` が付与される (gtag の `set` は以降の全イベントに効く)
 * - 2 回目以降のページ遷移は Enhanced Measurement が自動送信するため、呼び出しは
 *   ensure-user 完了後 (`AuthApiProvider`) またはログイン画面表示時 (`LoginPage`)
 *   の初回 1 回のみでよい
 */
export function sendInitialPageView(): void {
  if (!import.meta.env.PROD) return
  if (!import.meta.env.VITE_GA_MEASUREMENT_ID) return
  if (typeof window.gtag !== 'function') return

  window.gtag('event', 'page_view', {
    page_location: window.location.href,
    page_path: window.location.pathname + window.location.search,
  })
}

/**
 * GA4 に認証済みユーザーの `user_id` を設定する。
 *
 * - 本番環境かつ Measurement ID 設定済みかつ `window.gtag` 初期化済みの場合のみ送信する
 * - 非本番環境・ID 未設定・未初期化時は no-op（エラーも発生しない）
 * - `auth0_sub` 等の個人特定可能情報は渡さないこと（`users.external_id` のみ許容）
 */
export function setAnalyticsUserId(userId: string): void {
  if (!import.meta.env.PROD) return
  if (!import.meta.env.VITE_GA_MEASUREMENT_ID) return
  if (typeof window.gtag !== 'function') return

  window.gtag('set', { user_id: userId })
}

/** ログアウト時に GA4 の `user_id` をクリアする。ガード条件は {@link setAnalyticsUserId} と同じ。 */
export function clearAnalyticsUserId(): void {
  if (!import.meta.env.PROD) return
  if (!import.meta.env.VITE_GA_MEASUREMENT_ID) return
  if (typeof window.gtag !== 'function') return

  window.gtag('set', { user_id: null })
}

// ---------------------------------------------------------------------------
// カスタムイベント型定義
// ---------------------------------------------------------------------------

/** 論理画面名（URL 構造に依存しない） */
export type ScreenName =
  | 'login'
  | 'home'
  | 'course_detail'
  | 'lecture_detail'
  | 'material_detail'
  | 'chat_thread'
  | 'quiz_start'
  | 'quiz_answering'
  | 'quiz_result'

/** 教材種別（OpenAPI 契約のドメイン語彙に従う） */
type DocumentType = 'file' | 'link'

/** チャット送信のスコープ種別 */
type ScopeType = 'none' | 'course' | 'lecture' | 'material'

/** chat_message_send で許容される screen_name (spec 上 5 値固定) */
type ChatScreenName = Extract<
  ScreenName,
  'home' | 'chat_thread' | 'course_detail' | 'lecture_detail' | 'material_detail'
>

/** イベントパラメータ定義 */
interface MaterialViewParams {
  screen_name: ScreenName
  material_id: string
  material_title: string
  course_slug: string
  lecture_slug?: string
  document_type: DocumentType
}

interface MaterialLinkOpenParams {
  screen_name: ScreenName
  material_id: string
  material_title: string
  course_slug: string
  lecture_slug?: string
  document_type: 'link'
}

interface MaterialDownloadParams {
  screen_name: ScreenName
  material_id: string
  material_title: string
  course_slug?: string
  lecture_slug?: string
}

interface ChatMessageSendParamsNew {
  screen_name: ChatScreenName
  thread_kind: 'new'
  thread_correlation_id: string
  scope_type: ScopeType
  course_slug?: string
  lecture_slug?: string
  attached_material_count: number
  message_length: number
}

interface ChatMessageSendParamsExisting {
  screen_name: ChatScreenName
  thread_kind: 'existing'
  thread_id: string
  scope_type: ScopeType
  course_slug?: string
  lecture_slug?: string
  attached_material_count: number
  message_length: number
}

type ChatMessageSendParams = ChatMessageSendParamsNew | ChatMessageSendParamsExisting

interface ChatMessageEditSubmitParams {
  screen_name: 'chat_thread'
  thread_id: string
  message_id: string
  sequence_id: string
  message_length: number
  attached_material_count: number
}

interface QuizStartParams {
  screen_name: 'quiz_start'
  quiz_session_correlation_id: string
  course_slug: string
  lecture_slug: string
}

interface QuizAnswerParams {
  screen_name: 'quiz_answering'
  quiz_session_correlation_id: string
  course_slug: string
  lecture_slug: string
  question_id: string
  question_index: number
  question_elapsed_ms: number
  answer_status: 'answered' | 'skipped'
  selected_choice?: 'yes' | 'no'
}

interface QuizSubmitParams {
  screen_name: 'quiz_answering'
  quiz_session_correlation_id: string
  course_slug: string
  lecture_slug: string
  question_count: number
  answered_count: number
}

/** 送信可能なイベント名とパラメータの対応 */
type EventMap = {
  material_view: MaterialViewParams
  material_link_open: MaterialLinkOpenParams
  material_download: MaterialDownloadParams
  chat_message_send: ChatMessageSendParams
  chat_message_edit_submit: ChatMessageEditSubmitParams
  quiz_start: QuizStartParams
  quiz_answer: QuizAnswerParams
  quiz_submit: QuizSubmitParams
}

type EventName = keyof EventMap

/**
 * GA4 カスタムイベント送信ラッパー。
 *
 * - 本番環境かつ Measurement ID 設定済みかつ `window.gtag` 初期化済みの場合のみ送信する
 * - 非本番環境・ID 未設定・未初期化時は no-op（エラーも発生しない）
 * - 全イベントに共通パラメータ (`app_name`, `event_version`, `page_location`, `page_path`)
 *   を自動付与する
 * - `window.gtag` は `apps/learning-app/src/lib/analytics.ts` 内でのみ呼び出す
 *
 * センシティブ情報（チャット本文・教材本文・外部 URL・問題文・氏名等）は
 * 絶対にパラメータに含めないこと。
 */
export function trackEvent<K extends EventName>(eventName: K, params: EventMap[K]): void {
  if (!import.meta.env.PROD) return
  if (!import.meta.env.VITE_GA_MEASUREMENT_ID) return
  if (typeof window.gtag !== 'function') return

  const commonParams = {
    app_name: 'learning-app',
    event_version: 1,
    page_location: window.location.href,
    page_path: window.location.pathname + window.location.search,
  }

  window.gtag('event', eventName, { ...commonParams, ...params })
}
