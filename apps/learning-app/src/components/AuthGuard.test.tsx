import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi, type Mock } from 'vitest'
import { useAuth0 } from '@auth0/auth0-react'
import { createMockAuth0State } from '@/test/auth-helpers'
import AuthGuard from './AuthGuard'

vi.mock('@auth0/auth0-react')

const mockUseAuth0 = useAuth0 as unknown as Mock

describe('AuthGuard', () => {
  it('認証済みの場合、子コンポーネントを表示する', () => {
    mockUseAuth0.mockReturnValue(createMockAuth0State({ isAuthenticated: true }))

    render(
      <AuthGuard>
        <div>コンテンツ</div>
      </AuthGuard>
    )

    expect(screen.getByText('コンテンツ')).toBeInTheDocument()
  })

  it('ローディング中はスピナーを表示する', () => {
    mockUseAuth0.mockReturnValue(createMockAuth0State({ isLoading: true }))

    render(
      <AuthGuard>
        <div>コンテンツ</div>
      </AuthGuard>
    )

    expect(screen.queryByText('コンテンツ')).not.toBeInTheDocument()
  })

  it('未認証の場合、ログインページを表示する', () => {
    mockUseAuth0.mockReturnValue(createMockAuth0State({ isAuthenticated: false }))

    render(
      <AuthGuard>
        <div>コンテンツ</div>
      </AuthGuard>
    )

    expect(screen.queryByText('コンテンツ')).not.toBeInTheDocument()
    expect(screen.getByText('Quri')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Sign in to start/ })).toBeInTheDocument()
  })

  it('ログインボタンをクリックすると loginWithRedirect を呼び出す', async () => {
    const user = userEvent.setup()
    const loginWithRedirect = vi.fn()
    mockUseAuth0.mockReturnValue(
      createMockAuth0State({ isAuthenticated: false, loginWithRedirect })
    )

    render(
      <AuthGuard>
        <div>コンテンツ</div>
      </AuthGuard>
    )

    await user.click(screen.getByRole('button', { name: /Sign in to start/ }))

    expect(loginWithRedirect).toHaveBeenCalled()
  })

  it('エラー時にエラーメッセージと再試行ボタンを表示する', () => {
    mockUseAuth0.mockReturnValue(createMockAuth0State({ error: new Error('認証エラー') }))

    render(
      <AuthGuard>
        <div>コンテンツ</div>
      </AuthGuard>
    )

    expect(screen.getByText('認証に失敗しました')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /ログインへ戻る/ })).toBeInTheDocument()
    // 原因切り分け用の診断コードを表示する (受講生はスクリーンショットで共有できる)
    expect(screen.getByTestId('error-diagnostic-detail')).toHaveTextContent('Error: 認証エラー')
  })

  it('再試行ボタンをクリックすると loginWithRedirect を呼び出す', async () => {
    const user = userEvent.setup()
    const loginWithRedirect = vi.fn()
    mockUseAuth0.mockReturnValue(
      createMockAuth0State({
        error: new Error('認証エラー'),
        loginWithRedirect,
      })
    )

    render(
      <AuthGuard>
        <div>コンテンツ</div>
      </AuthGuard>
    )

    await user.click(screen.getByRole('button', { name: /ログインへ戻る/ }))

    expect(loginWithRedirect).toHaveBeenCalled()
  })
})
