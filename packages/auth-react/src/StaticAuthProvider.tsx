import { useMemo, type ReactNode } from 'react'
import { AuthContext, LoginRequiredError, type Auth, type AuthState } from './auth'

/** 固定の状態を useAuth() に渡す（Storybook・テスト用）。トークンは無く、login / logout は何もしない */
export function StaticAuthProvider({
  state,
  children,
}: Readonly<{ state: AuthState; children: ReactNode }>) {
  const value = useMemo<Auth>(
    () => ({
      ...state,
      getAccessToken: () =>
        Promise.reject(new LoginRequiredError('login_required', 'StaticAuthProvider has no token')),
      login: () => undefined,
      logout: () => undefined,
    }),
    [state]
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
