import { createContext, useContext } from 'react'

export interface AuthUser {
  userName: string
  onLogout: () => void
}

const AuthUserContext = createContext<AuthUser | null>(null)

export const AuthUserProvider = AuthUserContext.Provider

export function useAuthUser(): AuthUser {
  const value = useContext(AuthUserContext)
  if (!value) {
    throw new Error('useAuthUser must be used within an AuthUserProvider')
  }
  return value
}
