export type ApiMode = 'mock' | 'local' | 'auth0'

interface EnvLike {
  VITE_API_BASE_URL?: string
  VITE_AUTH0_DOMAIN?: string
  VITE_AUTH0_CLIENT_ID?: string
  VITE_AUTH0_AUDIENCE?: string
}

/**
 * 環境変数から API モードを解決する純関数。
 *
 * - VITE_API_BASE_URL 未設定 → 'mock'（MSW モード）
 * - VITE_API_BASE_URL 設定 + Auth0 変数すべて未設定 → 'local'（ローカル demo-api モード）
 * - VITE_API_BASE_URL 設定 + Auth0 変数が 1 つでも設定 → 'auth0'（Auth0 認証モード）
 *
 * テスト可能にするため env オブジェクトを引数で受け取れる純関数にしている（既定は import.meta.env）。
 */
export function resolveApiMode(env: EnvLike = import.meta.env as EnvLike): ApiMode {
  if (!env.VITE_API_BASE_URL) return 'mock'
  const hasAuth0 = !!(env.VITE_AUTH0_DOMAIN || env.VITE_AUTH0_CLIENT_ID || env.VITE_AUTH0_AUDIENCE)
  return hasAuth0 ? 'auth0' : 'local'
}
