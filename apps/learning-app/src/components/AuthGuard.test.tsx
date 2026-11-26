import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi, type Mock } from 'vitest'
import { AuthError, useAuth } from '@quri/auth-react'
import { AUTHENTICATED, createMockAuth } from '@/test/auth-helpers'
import AuthGuard from './AuthGuard'

vi.mock('@quri/auth-react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@quri/auth-react')>()),
  useAuth: vi.fn(),
}))

const mockUseAuth = useAuth as unknown as Mock

describe('AuthGuard', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('認証済みの場合、子コンポーネントを表示する', () => {
    mockUseAuth.mockReturnValue(createMockAuth(AUTHENTICATED))

    render(
      <AuthGuard>
        <div>コンテンツ</div>
      </AuthGuard>
    )

    expect(screen.getByText('コンテンツ')).toBeInTheDocument()
  })

  it('ローディング中はスピナーを表示する', () => {
    mockUseAuth.mockReturnValue(createMockAuth({ status: 'loading' }))

    render(
      <AuthGuard>
        <div>コンテンツ</div>
      </AuthGuard>
    )

    expect(screen.queryByText('コンテンツ')).not.toBeInTheDocument()
  })

  it('未認証の場合、ログインページを表示する', () => {
    mockUseAuth.mockReturnValue(createMockAuth())

    render(
      <AuthGuard>
        <div>コンテンツ</div>
      </AuthGuard>
    )

    expect(screen.queryByText('コンテンツ')).not.toBeInTheDocument()
    expect(screen.getByText('Quri')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Sign in to start/ })).toBeInTheDocument()
  })

  it('ログインボタンをクリックすると login を呼び出す', async () => {
    const user = userEvent.setup()
    const login = vi.fn()
    mockUseAuth.mockReturnValue(createMockAuth(undefined, { login }))

    render(
      <AuthGuard>
        <div>コンテンツ</div>
      </AuthGuard>
    )

    await user.click(screen.getByRole('button', { name: /Sign in to start/ }))

    expect(login).toHaveBeenCalled()
  })

  it('エラー時にエラーメッセージと再試行ボタンを表示する', () => {
    mockUseAuth.mockReturnValue(
      createMockAuth({ status: 'error', error: new AuthError('invalid_state', '認証エラー') })
    )

    render(
      <AuthGuard>
        <div>コンテンツ</div>
      </AuthGuard>
    )

    expect(screen.getByText('認証に失敗しました')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /ログインへ戻る/ })).toBeInTheDocument()
    // 原因切り分け用の診断コードを表示する (受講生はスクリーンショットで共有できる)
    expect(screen.getByTestId('error-diagnostic-detail')).toHaveTextContent(
      'auth invalid_state: 認証エラー'
    )
  })

  it('再試行ボタンをクリックすると login を呼び出す', async () => {
    const user = userEvent.setup()
    const login = vi.fn()
    mockUseAuth.mockReturnValue(
      createMockAuth(
        { status: 'error', error: new AuthError('invalid_state', '認証エラー') },
        { login }
      )
    )

    render(
      <AuthGuard>
        <div>コンテンツ</div>
      </AuthGuard>
    )

    await user.click(screen.getByRole('button', { name: /ログインへ戻る/ }))

    expect(login).toHaveBeenCalled()
  })

  it('通信の失敗では、ログインし直しではなく再読み込みを案内する', async () => {
    const user = userEvent.setup()
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    const login = vi.fn()
    mockUseAuth.mockReturnValue(
      createMockAuth(
        { status: 'error', error: new AuthError('network_error', 'Failed to fetch') },
        { login }
      )
    )

    render(
      <AuthGuard>
        <div>コンテンツ</div>
      </AuthGuard>
    )
    await user.click(screen.getByRole('button', { name: '再読み込み' }))

    expect(screen.getByText('通信に失敗しました')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /ログインへ戻る/ })).not.toBeInTheDocument()
    expect(reload).toHaveBeenCalledTimes(1)
    expect(login).not.toHaveBeenCalled()
  })
})
