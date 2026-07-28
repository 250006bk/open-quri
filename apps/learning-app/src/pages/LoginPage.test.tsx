import { render } from '@testing-library/react'
import { vi, type Mock } from 'vitest'
import { useAuth0 } from '@auth0/auth0-react'
import { createMockAuth0State } from '@/test/auth-helpers'
import { sendInitialPageView } from '@/lib/analytics'
import LoginPage from './LoginPage'

vi.mock('@auth0/auth0-react')
vi.mock('@/lib/analytics', () => ({
  sendInitialPageView: vi.fn(),
}))

const mockUseAuth0 = useAuth0 as unknown as Mock

describe('LoginPage', () => {
  beforeEach(() => {
    mockUseAuth0.mockReturnValue(createMockAuth0State({ isAuthenticated: false }))
    vi.mocked(sendInitialPageView).mockClear()
  })

  it('マウント時に初回 page_view を送信する (未認証訪問者は AuthApiProvider を経由しないため)', () => {
    render(<LoginPage />)

    expect(sendInitialPageView).toHaveBeenCalledOnce()
  })
})
