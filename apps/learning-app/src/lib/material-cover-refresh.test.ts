import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { shouldPollMaterialCovers, useRefreshMaterialCoversOnError } from './material-cover-refresh'

describe('shouldPollMaterialCovers', () => {
  it.each(['pending', 'processing'] as const)(
    '表紙未生成のPDFが%sなら再取得を続ける',
    (indexingStatus) => {
      expect(
        shouldPollMaterialCovers([
          {
            document_type: 'file',
            file_type: 'pdf',
            indexing_status: indexingStatus,
            thumbnail_url: null,
          },
        ])
      ).toBe(true)
    }
  )

  it.each([
    ['生成済み', 'processing', 'https://example.com/cover.webp'],
    ['処理完了', 'indexed', null],
    ['失敗', 'failed', null],
    ['PDF以外', 'processing', null],
  ] as const)('%sなら再取得を止める', (_label, indexingStatus, thumbnailUrl) => {
    expect(
      shouldPollMaterialCovers([
        {
          document_type: 'file',
          file_type: _label === 'PDF以外' ? 'txt' : 'pdf',
          indexing_status: indexingStatus,
          thumbnail_url: thumbnailUrl,
        },
      ])
    ).toBe(false)
  })
})

describe('useRefreshMaterialCoversOnError', () => {
  it('routeが変わるたびに一度だけ教材一覧を再取得する', () => {
    const refetchMaterials = vi.fn()
    const { result, rerender } = renderHook(
      ({ routeKey }) => useRefreshMaterialCoversOnError(refetchMaterials, routeKey),
      { initialProps: { routeKey: 'course-a' } }
    )

    act(() => {
      result.current()
      result.current()
    })
    expect(refetchMaterials).toHaveBeenCalledTimes(1)

    rerender({ routeKey: 'course-b' })
    act(() => {
      result.current()
      result.current()
    })
    expect(refetchMaterials).toHaveBeenCalledTimes(2)
  })
})
