export type ApiMode = 'mock' | 'local' | 'auth0'

interface EnvLike {
  VITE_API_BASE_URL?: string
  VITE_AUTH0_DOMAIN?: string
  VITE_AUTH0_CLIENT_ID?: string
  VITE_AUTH0_AUDIENCE?: string
}

/** 'mock' は MSW、'local' は認証なしの demo-api、'auth0' は Auth0 認証で API につなぐ。 */
export function resolveApiMode(env: EnvLike = import.meta.env as EnvLike): ApiMode {
  if (!env.VITE_API_BASE_URL) return 'mock'
  const hasAuth0 = !!(env.VITE_AUTH0_DOMAIN || env.VITE_AUTH0_CLIENT_ID || env.VITE_AUTH0_AUDIENCE)
  return hasAuth0 ? 'auth0' : 'local'
}
