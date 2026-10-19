import { describe, it, expect, vi, afterEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { TestApiProvider } from '@/test/api-test-utils'
import { useRenameThread } from './useRenameThread'

function wrapper(queryClient: QueryClient) {
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <TestApiProvider>{children}</TestApiProvider>
    </QueryClientProvider>
  )
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('useRenameThread', () => {
  it('title だけを PATCH で送る', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 204 }))
    const queryClient = new QueryClient()
    const { result } = renderHook(() => useRenameThread(), { wrapper: wrapper(queryClient) })

    await result.current('11111111-1111-1111-1111-111111111111', '注意機構のメモ')

    const request = fetchMock.mock.calls[0][0] as Request
    expect(request.url).toContain('/v1/threads/11111111-1111-1111-1111-111111111111')
    expect(request.method).toBe('PATCH')
    expect(await request.json()).toEqual({ title: '注意機構のメモ' })
  })

  it('成功したらスレッド一覧を再取得する', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 204 }))
    const queryClient = new QueryClient()
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    const { result } = renderHook(() => useRenameThread(), { wrapper: wrapper(queryClient) })

    await result.current('11111111-1111-1111-1111-111111111111', '新しい名前')

    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ['get', '/v1/threads'] })
    )
  })

  it('サーバーが失敗を返したら例外を投げる', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ detail: 'boom' }), {
        status: 500,
        headers: { 'content-type': 'application/json' },
      })
    )
    const queryClient = new QueryClient()
    const { result } = renderHook(() => useRenameThread(), { wrapper: wrapper(queryClient) })

    await expect(
      result.current('11111111-1111-1111-1111-111111111111', '新しい名前')
    ).rejects.toThrow()
  })
})
