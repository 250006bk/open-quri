import { render, cleanup, waitFor, screen, fireEvent } from '@testing-library/react'
import { vi, type Mock } from 'vitest'
import { AuthError, LoginRequiredError, useAuth } from '@quri/auth-react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createAuthenticatedClient } from '@/lib/api'
import { useApi } from '@/lib/api-context'
import { useAuthUser } from '@/lib/auth-context'
import { AUTHENTICATED, createMockAuth } from '@/test/auth-helpers'
import { setAnalyticsUserId, clearAnalyticsUserId, sendInitialPageView } from '@/lib/analytics'
import AuthApiProvider from './AuthApiProvider'

const mockExternalId = vi.hoisted(() => '11111111-1111-4111-8111-111111111111')

vi.mock('@quri/auth-react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@quri/auth-react')>()),
  useAuth: vi.fn(),
}))
vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>()
  return {
    ...actual,
    createAuthenticatedClient: vi.fn().mockReturnValue({
      GET: vi.fn(),
      PUT: vi.fn().mockResolvedValue({ data: { external_id: mockExternalId }, error: undefined }),
    }),
  }
})

vi.mock('@/lib/analytics', () => ({
  setAnalyticsUserId: vi.fn(),
  clearAnalyticsUserId: vi.fn(),
  sendInitialPageView: vi.fn(),
}))

const mockUseAuth = useAuth as unknown as Mock
const mockCreateAuthenticatedClient = createAuthenticatedClient as unknown as Mock

function createQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } })
}

/** ApiContext の値を読み出すテスト用コンポーネント */
function ApiConsumer() {
  const $api = useApi()
  return <div data-testid="api-available">{$api ? 'yes' : 'no'}</div>
}

describe('AuthApiProvider', () => {
  afterEach(() => {
    cleanup()
    mockCreateAuthenticatedClient.mockClear()
    mockCreateAuthenticatedClient.mockReturnValue({
      GET: vi.fn(),
      PUT: vi.fn().mockResolvedValue({ data: { external_id: mockExternalId }, error: undefined }),
    })
    vi.mocked(setAnalyticsUserId).mockClear()
    vi.mocked(clearAnalyticsUserId).mockClear()
    vi.mocked(sendInitialPageView).mockClear()
  })

  it('PUT /v1/users/me 成功後に external_id で GA4 の user_id を設定する', async () => {
    mockUseAuth.mockReturnValue(createMockAuth(AUTHENTICATED))

    render(
      <QueryClientProvider client={createQueryClient()}>
        <AuthApiProvider>
          <div>テストコンテンツ</div>
        </AuthApiProvider>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(setAnalyticsUserId).toHaveBeenCalledExactlyOnceWith(mockExternalId)
    })
  })

  it('PUT /v1/users/me 成功後に user_id 設定の後で初回 page_view を送信する', async () => {
    mockUseAuth.mockReturnValue(createMockAuth(AUTHENTICATED))

    render(
      <QueryClientProvider client={createQueryClient()}>
        <AuthApiProvider>
          <div>テストコンテンツ</div>
        </AuthApiProvider>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(sendInitialPageView).toHaveBeenCalledOnce()
    })
    const userIdCallOrder = vi.mocked(setAnalyticsUserId).mock.invocationCallOrder[0]
    const pageViewCallOrder = vi.mocked(sendInitialPageView).mock.invocationCallOrder[0]
    expect(userIdCallOrder).toBeLessThan(pageViewCallOrder)
  })

  it('ログアウト時に GA4 の user_id をクリアする', async () => {
    const mockState = createMockAuth(AUTHENTICATED)
    mockUseAuth.mockReturnValue(mockState)

    function LogoutTrigger() {
      const { onLogout } = useAuthUser()
      return (
        <button type="button" onClick={onLogout}>
          logout
        </button>
      )
    }

    render(
      <QueryClientProvider client={createQueryClient()}>
        <AuthApiProvider>
          <LogoutTrigger />
        </AuthApiProvider>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByText('logout')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByText('logout'))

    expect(clearAnalyticsUserId).toHaveBeenCalledOnce()
    expect(mockState.logout).toHaveBeenCalledOnce()
  })

  it('createAuthenticatedClient を呼んで認証付きクライアントを生成する', async () => {
    const mockState = createMockAuth(AUTHENTICATED)
    mockUseAuth.mockReturnValue(mockState)

    render(
      <QueryClientProvider client={createQueryClient()}>
        <AuthApiProvider>
          <div>child</div>
        </AuthApiProvider>
      </QueryClientProvider>
    )

    expect(mockCreateAuthenticatedClient).toHaveBeenCalledWith(
      mockState.getAccessToken,
      expect.any(Function)
    )
  })

  it('PUT /v1/users/me 成功後に ApiContext で $api を提供する', async () => {
    mockUseAuth.mockReturnValue(createMockAuth(AUTHENTICATED))

    const { getByTestId } = render(
      <QueryClientProvider client={createQueryClient()}>
        <AuthApiProvider>
          <ApiConsumer />
        </AuthApiProvider>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(getByTestId('api-available')).toHaveTextContent('yes')
    })
  })

  it('PUT /v1/users/me 成功後に子コンポーネントをレンダリングする', async () => {
    mockUseAuth.mockReturnValue(createMockAuth(AUTHENTICATED))

    const { getByText } = render(
      <QueryClientProvider client={createQueryClient()}>
        <AuthApiProvider>
          <div>テストコンテンツ</div>
        </AuthApiProvider>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(getByText('テストコンテンツ')).toBeInTheDocument()
    })
  })

  it('PUT /v1/users/me 完了前はローディングスピナーを表示する', () => {
    const mockClient = {
      GET: vi.fn(),
      PUT: vi.fn().mockReturnValue(new Promise(() => {})),
    }
    mockCreateAuthenticatedClient.mockReturnValue(mockClient)
    mockUseAuth.mockReturnValue(createMockAuth(AUTHENTICATED))

    const { container, queryByText } = render(
      <QueryClientProvider client={createQueryClient()}>
        <AuthApiProvider>
          <div>テストコンテンツ</div>
        </AuthApiProvider>
      </QueryClientProvider>
    )

    expect(queryByText('テストコンテンツ')).not.toBeInTheDocument()
    expect(container.querySelector('.animate-spin')).toBeInTheDocument()
  })

  it('PUT /v1/users/me が error response を返したとき children を render せず retry UI を表示する', async () => {
    const putMock = vi.fn().mockResolvedValue({
      data: undefined,
      error: { detail: 'Internal Server Error', status: 500 },
    })
    mockCreateAuthenticatedClient.mockReturnValue({ GET: vi.fn(), PUT: putMock })
    mockUseAuth.mockReturnValue(createMockAuth(AUTHENTICATED))

    const { queryByText } = render(
      <QueryClientProvider client={createQueryClient()}>
        <AuthApiProvider>
          <div>テストコンテンツ</div>
        </AuthApiProvider>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByText('ユーザー登録に失敗しました')).toBeInTheDocument()
    })
    expect(queryByText('テストコンテンツ')).not.toBeInTheDocument()
    // API がエラー応答を返した (= API に到達している) ことが分かる診断情報を表示する
    expect(screen.getByTestId('error-diagnostic-detail')).toHaveTextContent(
      'api 500: Internal Server Error'
    )
  })

  it('PUT /v1/users/me が reject したとき children を render せず retry UI を表示する', async () => {
    const putMock = vi.fn().mockRejectedValue(new Error('network error'))
    mockCreateAuthenticatedClient.mockReturnValue({ GET: vi.fn(), PUT: putMock })
    mockUseAuth.mockReturnValue(createMockAuth(AUTHENTICATED))

    const { queryByText } = render(
      <QueryClientProvider client={createQueryClient()}>
        <AuthApiProvider>
          <div>テストコンテンツ</div>
        </AuthApiProvider>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByText('ユーザー登録に失敗しました')).toBeInTheDocument()
    })
    expect(queryByText('テストコンテンツ')).not.toBeInTheDocument()
    // ネットワーク/CORS 等の例外内容を表示する
    expect(screen.getByTestId('error-diagnostic-detail')).toHaveTextContent('Error: network error')
  })

  it('トークン取得失敗 (ログインし直しが必要) のとき診断情報に auth エラーコードを表示する', async () => {
    const putMock = vi
      .fn()
      .mockRejectedValue(new LoginRequiredError('consent_required', 'Consent required'))
    mockCreateAuthenticatedClient.mockReturnValue({ GET: vi.fn(), PUT: putMock })
    mockUseAuth.mockReturnValue(createMockAuth(AUTHENTICATED))

    render(
      <QueryClientProvider client={createQueryClient()}>
        <AuthApiProvider>
          <div>テストコンテンツ</div>
        </AuthApiProvider>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('error-diagnostic-detail')).toHaveTextContent(
        'auth consent_required: Consent required'
      )
    })
  })

  it('トークン取得失敗 (通信の失敗) のとき診断情報に auth network_error を表示する', async () => {
    const putMock = vi.fn().mockRejectedValue(new AuthError('network_error', 'Failed to fetch'))
    mockCreateAuthenticatedClient.mockReturnValue({ GET: vi.fn(), PUT: putMock })
    mockUseAuth.mockReturnValue(createMockAuth(AUTHENTICATED))

    render(
      <QueryClientProvider client={createQueryClient()}>
        <AuthApiProvider>
          <div>テストコンテンツ</div>
        </AuthApiProvider>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('error-diagnostic-detail')).toHaveTextContent(
        'auth network_error: Failed to fetch'
      )
    })
  })

  it('エラー情報コピーボタンを押すと診断情報をクリップボードに書き込む', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { clipboard: { writeText } })
    const putMock = vi.fn().mockRejectedValue(new Error('network error'))
    mockCreateAuthenticatedClient.mockReturnValue({ GET: vi.fn(), PUT: putMock })
    mockUseAuth.mockReturnValue(createMockAuth(AUTHENTICATED))

    render(
      <QueryClientProvider client={createQueryClient()}>
        <AuthApiProvider>
          <div>テストコンテンツ</div>
        </AuthApiProvider>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByText('エラー情報をコピー')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByText('エラー情報をコピー'))

    expect(writeText).toHaveBeenCalledTimes(1)
    expect(writeText.mock.calls[0][0]).toContain('code: Error: network error')
    await waitFor(() => {
      expect(screen.getByText('コピーしました')).toBeInTheDocument()
    })
  })

  it('retry ボタンを押すと PUT が再発火し、成功すれば children を render する', async () => {
    let attempt = 0
    const putMock = vi.fn().mockImplementation(() => {
      attempt += 1
      if (attempt === 1) {
        return Promise.resolve({
          data: undefined,
          error: { detail: 'Internal Server Error', status: 500 },
        })
      }
      return Promise.resolve({ data: { external_id: mockExternalId }, error: undefined })
    })
    mockCreateAuthenticatedClient.mockReturnValue({ GET: vi.fn(), PUT: putMock })
    mockUseAuth.mockReturnValue(createMockAuth(AUTHENTICATED))

    const { getByText } = render(
      <QueryClientProvider client={createQueryClient()}>
        <AuthApiProvider>
          <div>テストコンテンツ</div>
        </AuthApiProvider>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByText('再試行')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByText('再試行'))

    await waitFor(() => {
      expect(getByText('テストコンテンツ')).toBeInTheDocument()
    })
    expect(putMock).toHaveBeenCalledTimes(2)
  })
})
