import { StrictMode } from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Route, Routes, useNavigate } from 'react-router-dom'
import createQueryClient from 'openapi-react-query'
import LecturePage from './LecturePage'
import { api } from '@/lib/api'
import { TestApiProvider } from '@/test/api-test-utils'

const mockApiGet = vi.fn()
const mockTrackEvent = vi.fn()
const mockCreateZipArchive = vi.fn()

vi.mock('@/lib/api', () => ({ api: { GET: (...args: unknown[]) => mockApiGet(...args) } }))
vi.mock('@/lib/analytics', () => ({
  trackEvent: (...args: unknown[]) => mockTrackEvent(...args),
}))
vi.mock('@/lib/createZipArchive', () => ({
  createZipArchive: (...args: unknown[]) => mockCreateZipArchive(...args),
}))
vi.mock('@/features/chat/hooks/useChatStream', () => ({
  useChatStream: () => ({ sendMessage: vi.fn() }),
}))
vi.mock('@/features/course', async () => ({
  useMaterialDownloadQueue: (await import('@/features/course/hooks/useMaterialDownloadQueue'))
    .useMaterialDownloadQueue,
}))

const course = { slug: 'llm-2026s', title: 'LLM講座', quiz_disabled: true }
const material = {
  id: 'mat-1',
  title: 'スライド',
  document_type: 'file',
  file_type: 'pdf',
  indexing_status: 'indexed',
  downloadable: true,
  document: { id: 'doc-1-en', locale: 'en', title: 'スライド', revised_at: '2026-10-19' },
}
const materials = [
  material,
  {
    ...material,
    id: 'mat-2',
    title: 'ノート',
    document: { ...material.document, id: 'doc-2-en', title: 'ノート' },
  },
]

function lectureData(lectureSlug: string) {
  return { slug: lectureSlug, title: lectureSlug, topics: [], is_quiz_available: false }
}

function response(data: unknown) {
  return { data, response: new Response(null, { status: 200 }) }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise
  })
  return { promise, resolve }
}

function NavigationButtons() {
  const navigate = useNavigate()
  return (
    <>
      <button onClick={() => navigate('/courses/llm-2026s/lectures/lecture-02')}>次の講義へ</button>
      <button onClick={() => navigate(-1)}>戻る</button>
    </>
  )
}

describe('LecturePage のZIP保存と画面遷移', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockCreateZipArchive.mockResolvedValue(new Blob([new Uint8Array([1, 2, 3])]))
    vi.stubGlobal('URL', class extends URL {})
    URL.createObjectURL = vi.fn(() => 'blob:lecture-materials')
    URL.revokeObjectURL = vi.fn()
    window.history.replaceState({}, '', '/courses/llm-2026s/lectures/lecture-02')
    window.history.pushState({}, '', '/courses/llm-2026s/lectures/lecture-01')
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it.each([
    { cached: false, label: '未取得の講義へ遷移', navigation: '次の講義へ' },
    { cached: true, label: '取得済みの講義へ遷移', navigation: '次の講義へ' },
    { cached: false, label: '未取得の講義へ戻る', navigation: '戻る' },
    { cached: true, label: '取得済みの講義へ戻る', navigation: '戻る' },
  ])(
    '$label で画面が切り替わると旧講義のZIPを中止し、保存も成功計測も行わない',
    async ({ cached, navigation }) => {
      const nextLecture = deferred<ReturnType<typeof response>>()
      const file = deferred<Response>()
      let fileSignal: AbortSignal | undefined
      mockApiGet.mockImplementation(
        (path: string, options?: { params?: { path?: { lecture_slug?: string } } }) => {
          const lectureSlug = options?.params?.path?.lecture_slug
          if (
            !cached &&
            lectureSlug === 'lecture-02' &&
            path === '/v1/courses/{course_slug}/lectures/{lecture_slug}'
          ) {
            return nextLecture.promise
          }
          if (path === '/v1/courses/{course_slug}') return Promise.resolve(response(course))
          if (path.endsWith('/materials')) return Promise.resolve(response(materials))
          if (lectureSlug) return Promise.resolve(response(lectureData(lectureSlug)))
          if (path === '/v1/threads') return Promise.resolve(response({ threads: [] }))
          return Promise.resolve(response(null))
        }
      )
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
        const url = input instanceof Request ? input.url : String(input)
        if (url === 'https://files.example/slide.pdf') {
          fileSignal = init?.signal ?? undefined
          return file.promise
        }
        return Promise.resolve(
          new Response(
            JSON.stringify({
              title: 'スライド',
              content_url: 'https://files.example/slide.pdf',
              file_type: 'pdf',
            }),
            {
              headers: { 'Content-Type': 'application/json' },
            }
          )
        )
      })
      const save = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
      const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      if (cached) {
        const $api = createQueryClient(api)
        const params = { path: { course_slug: 'llm-2026s', lecture_slug: 'lecture-02' } }
        queryClient.setQueryData(
          $api.queryOptions('get', '/v1/courses/{course_slug}/lectures/{lecture_slug}', { params })
            .queryKey,
          lectureData('lecture-02')
        )
        queryClient.setQueryData(
          $api.queryOptions('get', '/v1/courses/{course_slug}/lectures/{lecture_slug}/materials', {
            params: { ...params, query: { visible: true } },
          }).queryKey,
          materials
        )
      }
      render(
        <StrictMode>
          <QueryClientProvider client={queryClient}>
            <TestApiProvider>
              <BrowserRouter>
                <NavigationButtons />
                <Routes>
                  <Route
                    path="/courses/:courseSlug/lectures/:lectureSlug"
                    element={<LecturePage />}
                  />
                </Routes>
              </BrowserRouter>
            </TestApiProvider>
          </QueryClientProvider>
        </StrictMode>
      )
      await screen.findByText('lecture-01')
      fireEvent.click(screen.getByRole('button', { name: '一括ダウンロード' }))
      await waitFor(() => expect(fileSignal).toBeDefined())
      const detailRequest = fetchSpy.mock.calls[0][0]
      expect(
        detailRequest instanceof Request ? detailRequest.url : String(detailRequest)
      ).toContain('/v1/documents/doc-1-en')

      fireEvent.click(screen.getByRole('button', { name: navigation }))
      await waitFor(() =>
        expect(window.location.pathname).toBe('/courses/llm-2026s/lectures/lecture-02')
      )
      if (cached) await screen.findByText('lecture-02')
      else {
        await waitFor(() =>
          expect(
            mockApiGet.mock.calls.some(
              ([, options]) => options?.params?.path?.lecture_slug === 'lecture-02'
            )
          ).toBe(true)
        )
        expect(screen.queryByText('lecture-02')).not.toBeInTheDocument()
        expect(screen.getByText('lecture-01')).toBeVisible()
        expect(screen.queryByText('読み込み中…')).not.toBeInTheDocument()
        expect(fileSignal?.aborted).toBe(false)
        expect(save).not.toHaveBeenCalled()

        await act(async () => nextLecture.resolve(response(lectureData('lecture-02'))))
        await screen.findByText('lecture-02')
      }

      expect(screen.queryByText('lecture-01')).not.toBeInTheDocument()
      expect(fileSignal?.aborted).toBe(true)
      await act(async () => file.resolve(new Response(new Uint8Array([10, 20, 30]))))
      expect(fetchSpy).toHaveBeenCalledTimes(2)
      expect(mockCreateZipArchive).not.toHaveBeenCalled()
      expect(save).not.toHaveBeenCalled()
      expect(mockTrackEvent).not.toHaveBeenCalledWith('material_download', expect.anything())
      queryClient.clear()
    }
  )
})
