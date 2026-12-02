import { describe, expect, it } from 'vitest'
import { checkpointLabels } from './checkpoint-label'

const now = new Date('2026-11-29T09:30:00Z')
const options = { locale: 'ja', now, timeZone: 'Asia/Tokyo' }

describe('checkpointLabels', () => {
  it('今日の編集は時刻だけ、前の日の編集は日付と時刻で示す', () => {
    const labels = checkpointLabels(
      [
        { checkpoint: 1, created_at: '2026-11-28T09:05:00Z' },
        { checkpoint: 2, created_at: '2026-11-29T09:09:00Z' },
      ],
      options
    )

    expect(labels.get(1)).toBe('11/28 18:05')
    expect(labels.get(2)).toBe('18:09')
  })

  it('同じ分の編集が並ぶときは、秒まで示して見分けられるようにする', () => {
    const labels = checkpointLabels(
      [
        { checkpoint: 1, created_at: '2026-11-29T09:09:05Z' },
        { checkpoint: 2, created_at: '2026-11-29T09:09:40Z' },
        { checkpoint: 3, created_at: '2026-11-29T09:20:00Z' },
      ],
      options
    )

    expect([labels.get(1), labels.get(2), labels.get(3)]).toEqual(['18:09:05', '18:09:40', '18:20'])
  })

  it('利用者の言語の書き方で示す', () => {
    const labels = checkpointLabels([{ checkpoint: 1, created_at: '2026-11-28T09:05:00Z' }], {
      ...options,
      locale: 'en',
    })

    expect(labels.get(1)).toBe('11/28, 06:05 PM')
  })
})
