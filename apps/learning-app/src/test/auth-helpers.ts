import { vi, type Mock } from 'vitest'
import type { Auth, AuthState } from '@quri/auth-react'

/** useAuth() の戻り値の偽物。メソッドは vi.fn() なので、呼び出しを確かめられる */
export type MockAuth = Auth & {
  getAccessToken: Mock<Auth['getAccessToken']>
  login: Mock<Auth['login']>
  logout: Mock<Auth['logout']>
}

export const AUTHENTICATED: AuthState = {
  status: 'authenticated',
  user: { sub: 'user-1', name: 'Test User' },
}

const UNAUTHENTICATED: AuthState = { status: 'unauthenticated' }

export function createMockAuth(
  state: AuthState = UNAUTHENTICATED,
  actions: Partial<Pick<MockAuth, 'getAccessToken' | 'login' | 'logout'>> = {}
): MockAuth {
  return {
    ...state,
    getAccessToken: vi.fn<Auth['getAccessToken']>().mockResolvedValue('mock-access-token'),
    login: vi.fn<Auth['login']>().mockResolvedValue(undefined),
    logout: vi.fn<Auth['logout']>().mockResolvedValue(undefined),
    ...actions,
  }
}
