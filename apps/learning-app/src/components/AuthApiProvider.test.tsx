import { render, cleanup, waitFor, screen, fireEvent } from '@testing-library/react'
import { vi, type Mock } from 'vitest'
import { useAuth0 } from '@auth0/auth0-react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createAuthenticatedClient } from '@/lib/api'
import { useApi } from '@/lib/api-context'
import { createMockAuth0State } from '@/test/auth-helpers'
import AuthApiProvider from './AuthApiProvider'

vi.mock('@auth0/auth0-react')
vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>()
  return {
    ...actual,
    createAuthenticatedClient: vi.fn().mockReturnValue({
      GET: vi.fn(),
      PUT: vi.fn().mockResolvedValue({ data: undefined, error: undefined }),
    }),
  }
})

const mockUseAuth0 = useAuth0 as unknown as Mock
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
      PUT: vi.fn().mockResolvedValue({ data: undefined, error: undefined }),
    })
  })

  it('createAuthenticatedClient を呼んで認証付きクライアントを生成する', async () => {
    const mockState = createMockAuth0State({ isAuthenticated: true })
    mockUseAuth0.mockReturnValue(mockState)

    render(
      <QueryClientProvider client={createQueryClient()}>
        <AuthApiProvider>
          <div>child</div>
        </AuthApiProvider>
      </QueryClientProvider>
    )

    expect(mockCreateAuthenticatedClient).toHaveBeenCalledWith(
      mockState.getAccessTokenSilently,
      expect.any(Function)
    )
  })

  it('PUT /v1/users/me 成功後に ApiContext で $api を提供する', async () => {
    mockUseAuth0.mockReturnValue(createMockAuth0State({ isAuthenticated: true }))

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
    mockUseAuth0.mockReturnValue(createMockAuth0State({ isAuthenticated: true }))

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
    mockUseAuth0.mockReturnValue(createMockAuth0State({ isAuthenticated: true }))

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
    mockUseAuth0.mockReturnValue(createMockAuth0State({ isAuthenticated: true }))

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
    expect(screen.getByTestId('ensure-user-error-detail')).toHaveTextContent(
      'api 500: Internal Server Error'
    )
  })

  it('PUT /v1/users/me が reject したとき children を render せず retry UI を表示する', async () => {
    const putMock = vi.fn().mockRejectedValue(new Error('network error'))
    mockCreateAuthenticatedClient.mockReturnValue({ GET: vi.fn(), PUT: putMock })
    mockUseAuth0.mockReturnValue(createMockAuth0State({ isAuthenticated: true }))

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
    expect(screen.getByTestId('ensure-user-error-detail')).toHaveTextContent('Error: network error')
  })

  it('トークン取得失敗 (Auth0 エラー) のとき診断情報に auth エラーコードを表示する', async () => {
    const putMock = vi
      .fn()
      .mockRejectedValue({ error: 'consent_required', error_description: 'Consent required' })
    mockCreateAuthenticatedClient.mockReturnValue({ GET: vi.fn(), PUT: putMock })
    mockUseAuth0.mockReturnValue(createMockAuth0State({ isAuthenticated: true }))

    render(
      <QueryClientProvider client={createQueryClient()}>
        <AuthApiProvider>
          <div>テストコンテンツ</div>
        </AuthApiProvider>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('ensure-user-error-detail')).toHaveTextContent(
        'auth consent_required: Consent required'
      )
    })
  })

  it('エラー情報コピーボタンを押すと診断情報をクリップボードに書き込む', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { clipboard: { writeText } })
    const putMock = vi.fn().mockRejectedValue(new Error('network error'))
    mockCreateAuthenticatedClient.mockReturnValue({ GET: vi.fn(), PUT: putMock })
    mockUseAuth0.mockReturnValue(createMockAuth0State({ isAuthenticated: true }))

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
      return Promise.resolve({ data: undefined, error: undefined })
    })
    mockCreateAuthenticatedClient.mockReturnValue({ GET: vi.fn(), PUT: putMock })
    mockUseAuth0.mockReturnValue(createMockAuth0State({ isAuthenticated: true }))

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
