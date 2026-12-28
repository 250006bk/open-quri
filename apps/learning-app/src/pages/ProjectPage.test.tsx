import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Link, MemoryRouter, Route, Routes, useParams } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useChatStore } from '@/features/chat'
import { TestApiProvider } from '@/test/api-test-utils'
import ProjectPage from './ProjectPage'

const mockGet = vi.fn()
const mockPost = vi.fn()
const sendMessage = vi.fn()

vi.mock('@/lib/desktop-api', async () => {
  const { default: createQueryClient } = await import('openapi-react-query')
  return {
    $desktopApi: createQueryClient({
      GET: (...args: unknown[]) => mockGet(...args),
      POST: (...args: unknown[]) => mockPost(...args),
    } as never),
  }
})

vi.mock('@/features/chat/hooks/useChatStream', () => ({
  useChatStream: () => ({ sendMessage }),
}))

const PROJECT_ID = '55555555-5555-5555-5555-555555555555'
const NEW_THREAD_ID = '66666666-6666-6666-6666-666666666666'

const respond = (data: unknown, status = 200) => ({
  data,
  response: new Response(null, { status }),
})
const failWith = (detail: string, status: number) => ({
  error: { detail },
  response: new Response(null, { status }),
})

function ChatProbe() {
  return (
    <>
      <p>チャット {useParams().threadId}</p>
      <Link to={`/projects/${PROJECT_ID}`}>プロジェクトへ戻る</Link>
    </>
  )
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <TestApiProvider>
        <MemoryRouter initialEntries={[`/projects/${PROJECT_ID}`]}>
          <Routes>
            <Route path="/projects/:projectId" element={<ProjectPage />} />
            <Route path="/chat/:threadId" element={<ChatProbe />} />
          </Routes>
        </MemoryRouter>
      </TestApiProvider>
    </QueryClientProvider>
  )
}

describe('ProjectPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useChatStore.setState({ threads: new Map() })
    mockGet.mockResolvedValue(
      respond({
        id: PROJECT_ID,
        title: '短歌の生成',
        goal: null,
        description: null,
        threads: [{ id: 'thread-1', title: '最初のチャット' }],
      })
    )
  })

  it('プロジェクトの中に会話を作り、その会話に最初の質問を送って開く', async () => {
    mockPost.mockResolvedValue(respond({ id: NEW_THREAD_ID }, 201))
    renderPage()

    await userEvent.type(await screen.findByRole('textbox'), '教材を作って{Enter}')

    expect(await screen.findByText(`チャット ${NEW_THREAD_ID}`)).toBeInTheDocument()
    expect(mockPost).toHaveBeenCalledExactlyOnceWith(
      '/v1/projects/{project_id}/threads',
      expect.objectContaining({
        params: { path: { project_id: PROJECT_ID } },
        body: { message: '教材を作って' },
      })
    )
    expect(sendMessage).toHaveBeenCalledExactlyOnceWith('教材を作って', { threadId: NEW_THREAD_ID })
    // ストアにない会話への送信は、プロジェクトの外の新しい会話になる
    expect(useChatStore.getState().threads.has(NEW_THREAD_ID)).toBe(true)
  })

  it('会話を作り終える前に画面を離れても、最初の質問を送り、離れた先から引き戻さない', async () => {
    const creating = Promise.withResolvers<unknown>()
    mockPost.mockReturnValue(creating.promise)
    renderPage()

    await userEvent.type(await screen.findByRole('textbox'), '教材を作って{Enter}')
    await userEvent.click(screen.getByRole('button', { name: '最初のチャット' }))
    creating.resolve(respond({ id: NEW_THREAD_ID }, 201))

    await waitFor(() =>
      expect(sendMessage).toHaveBeenCalledExactlyOnceWith('教材を作って', {
        threadId: NEW_THREAD_ID,
      })
    )
    expect(screen.getByText('チャット thread-1')).toBeInTheDocument()
  })

  it('会話を作り終える前に画面へ戻っても、作った会話を一覧に出す', async () => {
    const project = (await mockGet()).data
    const creating = Promise.withResolvers<unknown>()
    mockPost.mockReturnValue(creating.promise)
    renderPage()

    await userEvent.type(await screen.findByRole('textbox'), '教材を作って{Enter}')
    await userEvent.click(screen.getByRole('button', { name: '最初のチャット' }))
    await userEvent.click(screen.getByRole('link', { name: 'プロジェクトへ戻る' }))
    await screen.findByRole('button', { name: '最初のチャット' })

    const created = { id: NEW_THREAD_ID, title: '教材を作って' }
    mockGet.mockResolvedValue(respond({ ...project, threads: [created, ...project.threads] }))
    creating.resolve(respond({ id: NEW_THREAD_ID }, 201))

    expect(await screen.findByRole('button', { name: '教材を作って' })).toBeInTheDocument()
    // 送り終えた質問を残すと、もう一度送ってしまう
    expect(screen.getByRole('textbox')).toHaveValue('')
  })

  it('長すぎる質問では、会話を作らずに知らせて入力を残し、短くすれば送れる', async () => {
    mockPost.mockResolvedValue(respond({ id: NEW_THREAD_ID }, 201))
    renderPage()
    const input = await screen.findByRole('textbox')

    fireEvent.input(input, { target: { value: 'あ'.repeat(10_001) } })
    await userEvent.click(screen.getByRole('button', { name: '送信' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('質問は10,000文字までです。')
    expect(input).toHaveValue('あ'.repeat(10_001))
    expect(mockPost).not.toHaveBeenCalled()

    // 絵文字も、サーバーと同じく 1 文字と数える
    const longest = '😀'.repeat(10_000)
    fireEvent.input(input, { target: { value: longest } })
    await userEvent.click(screen.getByRole('button', { name: '送信' }))

    await waitFor(() =>
      expect(sendMessage).toHaveBeenCalledExactlyOnceWith(longest, { threadId: NEW_THREAD_ID })
    )
  })

  it('会話を作れなければ、質問を送らず、書いた質問を残して知らせる', async () => {
    mockPost.mockResolvedValue(failWith('Internal Server Error', 500))
    renderPage()

    await userEvent.type(await screen.findByRole('textbox'), '教材を作って{Enter}')

    expect(await screen.findByRole('alert')).toHaveTextContent('チャットを始められませんでした。')
    expect(screen.getByRole('textbox')).toHaveValue('教材を作って')
    expect(sendMessage).not.toHaveBeenCalled()
  })

  it('画面を離れている間に会話を作れなければ、戻ったときに、書いた質問を残して知らせ、送り直せる', async () => {
    const creating = Promise.withResolvers<unknown>()
    mockPost.mockReturnValueOnce(creating.promise)
    renderPage()

    await userEvent.type(await screen.findByRole('textbox'), '教材を作って{Enter}')
    await userEvent.click(screen.getByRole('button', { name: '最初のチャット' }))
    creating.resolve(failWith('Internal Server Error', 500))
    await waitFor(() => expect(mockPost).toHaveResolved())
    await userEvent.click(screen.getByRole('link', { name: 'プロジェクトへ戻る' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('チャットを始められませんでした。')
    expect(screen.getByRole('textbox')).toHaveValue('教材を作って')

    mockPost.mockResolvedValue(respond({ id: NEW_THREAD_ID }, 201))
    await userEvent.click(screen.getByRole('button', { name: '送信' }))
    expect(await screen.findByText(`チャット ${NEW_THREAD_ID}`)).toBeInTheDocument()
    expect(sendMessage).toHaveBeenCalledExactlyOnceWith('教材を作って', { threadId: NEW_THREAD_ID })
  })

  it('会話を作り終える前に画面へ戻ると、作っている質問を出し、作れなければ知らせる', async () => {
    const creating = Promise.withResolvers<unknown>()
    mockPost.mockReturnValue(creating.promise)
    renderPage()

    await userEvent.type(await screen.findByRole('textbox'), '教材を作って{Enter}')
    await userEvent.click(screen.getByRole('button', { name: '最初のチャット' }))
    await userEvent.click(screen.getByRole('link', { name: 'プロジェクトへ戻る' }))

    const input = await screen.findByRole('textbox')
    expect(input).toHaveValue('教材を作って')
    expect(input).toBeDisabled()

    creating.resolve(failWith('Internal Server Error', 500))
    expect(await screen.findByRole('alert')).toHaveTextContent('チャットを始められませんでした。')
    expect(input).toHaveValue('教材を作って')
    expect(input).toBeEnabled()
  })

  it('チャットを選ぶと、そのチャットを開く', async () => {
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: '最初のチャット' }))

    expect(await screen.findByText('チャット thread-1')).toBeInTheDocument()
  })

  it('プロジェクトがなければ、見つからないことを出す', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mockGet.mockResolvedValue(failWith('Project not found', 404))
    renderPage()

    await waitFor(() =>
      expect(screen.getByText('プロジェクトが見つかりませんでした。')).toBeInTheDocument()
    )
  })
})
