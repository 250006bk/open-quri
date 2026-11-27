export type ApiMode = 'mock' | 'local' | 'auth0' | 'oidc'

interface EnvLike {
  VITE_API_BASE_URL?: string
  VITE_AUTH0_DOMAIN?: string
  VITE_AUTH0_CLIENT_ID?: string
  VITE_AUTH0_AUDIENCE?: string
  VITE_OIDC_AUTHORITY?: string
  VITE_OIDC_CLIENT_ID?: string
}

/** 'mock' は MSW、'local' は認証なしの demo-api、'auth0' / 'oidc' は認証つきで API につなぐ（変数が 1 つでもあれば認証モード）。 */
export function resolveApiMode(env: EnvLike = import.meta.env as EnvLike): ApiMode {
  if (!env.VITE_API_BASE_URL) return 'mock'
  if (env.VITE_OIDC_AUTHORITY || env.VITE_OIDC_CLIENT_ID) return 'oidc'
  const hasAuth0 = !!(env.VITE_AUTH0_DOMAIN || env.VITE_AUTH0_CLIENT_ID || env.VITE_AUTH0_AUDIENCE)
  return hasAuth0 ? 'auth0' : 'local'
}
