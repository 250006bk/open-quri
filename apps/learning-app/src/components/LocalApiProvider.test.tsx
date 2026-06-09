import { render, cleanup, waitFor, screen, fireEvent } from '@testing-library/react'
import { vi, type Mock } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { api, createAuthenticatedClient } from '@/lib/api'
import { useAuthUser } from '@/lib/auth-context'
import LocalApiProvider from './LocalApiProvider'

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>()
  return {
    ...actual,
    api: {
      PUT: vi.fn().mockResolvedValue({ data: undefined, error: undefined }),
    },
    createAuthenticatedClient: vi.fn().mockReturnValue({
      GET: vi.fn(),
      PUT: vi.fn().mockResolvedValue({ data: undefined, error: undefined }),
    }),
  }
})

const mockApiPut = (api as unknown as { PUT: Mock }).PUT
const mockCreateAuthenticatedClient = createAuthenticatedClient as unknown as Mock

function createQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } })
}

/** AuthUserContext の値を読み出すテスト用コンポーネント */
function AuthConsumer() {
  const authUser = useAuthUser()
  return <div data-testid="user-name">{authUser.userName}</div>
}

describe('LocalApiProvider', () => {
  afterEach(() => {
    cleanup()
    mockApiPut.mockClear()
    mockApiPut.mockResolvedValue({ data: undefined, error: undefined })
    mockCreateAuthenticatedClient.mockClear()
  })

  it('PUT /v1/users/me 成功後に children をレンダリングする（素の api クライアント使用 = Authorization ヘッダなし）', async () => {
    // 素の api クライアント（createAuthenticatedClient なし）が使われることで
    // Authorization ヘッダが付かないことを確認する
    const { getByText } = render(
      <QueryClientProvider client={createQueryClient()}>
        <LocalApiProvider>
          <div>テストコンテンツ</div>
        </LocalApiProvider>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(getByText('テストコンテンツ')).toBeInTheDocument()
    })

    // 素の api.PUT が呼ばれた（認証なしクライアント）
    expect(mockApiPut).toHaveBeenCalledWith('/v1/users/me')
    // createAuthenticatedClient は呼ばれていない（Authorization ヘッダが付かない証明）
    expect(mockCreateAuthenticatedClient).not.toHaveBeenCalled()
  })

  it('PUT /v1/users/me 完了前はローディングスピナーを表示する', () => {
    mockApiPut.mockReturnValue(new Promise(() => {}))

    const { container, queryByText } = render(
      <QueryClientProvider client={createQueryClient()}>
        <LocalApiProvider>
          <div>テストコンテンツ</div>
        </LocalApiProvider>
      </QueryClientProvider>
    )

    expect(queryByText('テストコンテンツ')).not.toBeInTheDocument()
    expect(container.querySelector('.animate-spin')).toBeInTheDocument()
  })

  it('PUT /v1/users/me が error response を返したとき children を render せず retry UI を表示する', async () => {
    mockApiPut.mockResolvedValue({
      data: undefined,
      error: { detail: 'Internal Server Error', status: 500 },
    })

    const { queryByText } = render(
      <QueryClientProvider client={createQueryClient()}>
        <LocalApiProvider>
          <div>テストコンテンツ</div>
        </LocalApiProvider>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByText('ユーザー登録に失敗しました')).toBeInTheDocument()
    })
    expect(queryByText('テストコンテンツ')).not.toBeInTheDocument()
  })

  it('PUT /v1/users/me が reject したとき children を render せず retry UI を表示する', async () => {
    mockApiPut.mockRejectedValue(new Error('network error'))

    const { queryByText } = render(
      <QueryClientProvider client={createQueryClient()}>
        <LocalApiProvider>
          <div>テストコンテンツ</div>
        </LocalApiProvider>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByText('ユーザー登録に失敗しました')).toBeInTheDocument()
    })
    expect(queryByText('テストコンテンツ')).not.toBeInTheDocument()
  })

  it('retry ボタンを押すと PUT が再発火し、成功すれば children を render する', async () => {
    let attempt = 0
    mockApiPut.mockImplementation(() => {
      attempt += 1
      if (attempt === 1) {
        return Promise.resolve({
          data: undefined,
          error: { detail: 'Internal Server Error', status: 500 },
        })
      }
      return Promise.resolve({ data: undefined, error: undefined })
    })

    const { getByText } = render(
      <QueryClientProvider client={createQueryClient()}>
        <LocalApiProvider>
          <div>テストコンテンツ</div>
        </LocalApiProvider>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByText('再試行')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByText('再試行'))

    await waitFor(() => {
      expect(getByText('テストコンテンツ')).toBeInTheDocument()
    })
    expect(mockApiPut).toHaveBeenCalledTimes(2)
  })

  it('userName にローカルモード文言（ローカルモード）を設定する', async () => {
    render(
      <QueryClientProvider client={createQueryClient()}>
        <LocalApiProvider>
          <AuthConsumer />
        </LocalApiProvider>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('user-name')).toHaveTextContent('ローカルモード')
    })
  })
})
