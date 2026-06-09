/**
 * Auth0 テスト用ヘルパー
 * @auth0/auth0-react のモックを提供する
 */
import { vi } from 'vitest'

export interface MockAuth0State {
  isAuthenticated: boolean
  isLoading: boolean
  error?: Error
  user?: { name?: string; sub?: string }
  loginWithRedirect: ReturnType<typeof vi.fn>
  logout: ReturnType<typeof vi.fn>
  getAccessTokenSilently: ReturnType<typeof vi.fn>
}

export function createMockAuth0State(overrides: Partial<MockAuth0State> = {}): MockAuth0State {
  return {
    isAuthenticated: false,
    isLoading: false,
    error: undefined,
    user: undefined,
    loginWithRedirect: vi.fn(),
    logout: vi.fn(),
    getAccessTokenSilently: vi.fn().mockResolvedValue('mock-access-token'),
    ...overrides,
  }
}
