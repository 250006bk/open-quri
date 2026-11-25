import { renderHook } from '@testing-library/react'
import { LoginRequiredError, useAuth } from './auth'
import { StaticAuthProvider } from './StaticAuthProvider'

describe('StaticAuthProvider', () => {
  it('渡した状態をそのまま useAuth() に渡す', () => {
    const { result } = renderHook(() => useAuth(), {
      wrapper: ({ children }) => (
        <StaticAuthProvider
          state={{ status: 'authenticated', user: { sub: 'user-1', name: 'Ada' } }}
        >
          {children}
        </StaticAuthProvider>
      ),
    })

    expect(result.current).toMatchObject({
      status: 'authenticated',
      user: { sub: 'user-1', name: 'Ada' },
    })
  })

  it('トークンは無いので LoginRequiredError で失敗し、login / logout は何もしない', async () => {
    const { result } = renderHook(() => useAuth(), {
      wrapper: ({ children }) => (
        <StaticAuthProvider state={{ status: 'unauthenticated' }}>{children}</StaticAuthProvider>
      ),
    })

    await expect(result.current.getAccessToken()).rejects.toBeInstanceOf(LoginRequiredError)
    await expect(result.current.login()).resolves.toBeUndefined()
    await expect(result.current.logout()).resolves.toBeUndefined()
  })
})
