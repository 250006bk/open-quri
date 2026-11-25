import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi, type Mock } from 'vitest'
import { useAuth } from '@quri/auth-react'
import { createMockAuth } from '@/test/auth-helpers'
import { sendInitialPageView } from '@/lib/analytics'
import LoginPage from './LoginPage'

vi.mock('@quri/auth-react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@quri/auth-react')>()),
  useAuth: vi.fn(),
}))
vi.mock('@/lib/analytics', () => ({
  sendInitialPageView: vi.fn(),
}))

const mockUseAuth = useAuth as unknown as Mock

describe('LoginPage', () => {
  beforeEach(() => {
    mockUseAuth.mockReturnValue(createMockAuth())
    vi.mocked(sendInitialPageView).mockClear()
  })

  it('マウント時に初回 page_view を送信する (未認証訪問者は AuthApiProvider を経由しないため)', () => {
    render(<LoginPage />)

    expect(sendInitialPageView).toHaveBeenCalledOnce()
  })

  it('ログインボタンをクリックすると現在の URL を returnTo に渡して login を呼び出す', async () => {
    const user = userEvent.setup()
    const login = vi.fn()
    mockUseAuth.mockReturnValue(createMockAuth(undefined, { login }))
    window.history.pushState({}, '', '/courses/ml-101?tab=materials')

    render(<LoginPage />)
    await user.click(screen.getByRole('button', { name: /Sign in to start/ }))

    expect(login).toHaveBeenCalledWith({ returnTo: '/courses/ml-101?tab=materials' })
  })
})
