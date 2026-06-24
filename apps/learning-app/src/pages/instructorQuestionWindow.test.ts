import { describe, it, expect } from 'vitest'
import {
  deriveInstructorQuestionWindow,
  isWithinInstructorQuestionWindow,
  nextInstructorQuestionBoundary,
} from './instructorQuestionWindow'

describe('deriveInstructorQuestionWindow', () => {
  const scheduledAt = '2026-04-08T10:00:00+09:00'

  it('instructor_question_opens_at が設定されていれば opens として使用する', () => {
    // closes_at も明示設定することで windowDays 由来の導出と分離する
    const result = deriveInstructorQuestionWindow(
      {
        scheduled_at: scheduledAt,
        instructor_question_opens_at: '2026-04-01T00:00:00Z',
        instructor_question_closes_at: '2026-04-20T00:00:00Z',
      },
      7
    )
    expect(result.opens).toEqual(new Date('2026-04-01T00:00:00Z'))
    expect(result.closes).toEqual(new Date('2026-04-20T00:00:00Z'))
  })

  it('instructor_question_closes_at が設定されていれば closes として使用する', () => {
    const result = deriveInstructorQuestionWindow(
      {
        scheduled_at: scheduledAt,
        instructor_question_opens_at: null,
        instructor_question_closes_at: '2026-04-20T00:00:00Z',
      },
      7
    )
    expect(result.closes).toEqual(new Date('2026-04-20T00:00:00Z'))
  })

  it('opens_at 未設定 かつ windowDays あり かつ scheduled_at あり → opens = scheduled_at', () => {
    const result = deriveInstructorQuestionWindow(
      {
        scheduled_at: scheduledAt,
        instructor_question_opens_at: null,
        instructor_question_closes_at: null,
      },
      7
    )
    expect(result.opens).toEqual(new Date(scheduledAt))
  })

  it('closes_at 未設定 かつ windowDays=7 かつ scheduled_at あり → closes = scheduled_at + 7日', () => {
    const result = deriveInstructorQuestionWindow(
      {
        scheduled_at: scheduledAt,
        instructor_question_opens_at: null,
        instructor_question_closes_at: null,
      },
      7
    )
    const expected = new Date(new Date(scheduledAt).getTime() + 7 * 86400000)
    expect(result.closes).toEqual(expected)
  })

  it('windowDays が null かつ scheduled_at あり → opens/closes ともに null（制限なし）', () => {
    const result = deriveInstructorQuestionWindow(
      {
        scheduled_at: scheduledAt,
        instructor_question_opens_at: null,
        instructor_question_closes_at: null,
      },
      null
    )
    expect(result.opens).toBeNull()
    expect(result.closes).toBeNull()
  })

  it('scheduled_at が null かつ windowDays あり → opens/closes ともに null（制限なし）', () => {
    const result = deriveInstructorQuestionWindow(
      {
        scheduled_at: null,
        instructor_question_opens_at: null,
        instructor_question_closes_at: null,
      },
      7
    )
    expect(result.opens).toBeNull()
    expect(result.closes).toBeNull()
  })
})

describe('isWithinInstructorQuestionWindow', () => {
  const now = new Date('2026-04-10T12:00:00Z')

  it('opens/closes ともに null → 常に期間内', () => {
    expect(isWithinInstructorQuestionWindow({ opens: null, closes: null }, now)).toBe(true)
  })

  it('now が opens 以降 かつ closes 以前 → 期間内', () => {
    expect(
      isWithinInstructorQuestionWindow(
        {
          opens: new Date('2026-04-08T00:00:00Z'),
          closes: new Date('2026-04-15T00:00:00Z'),
        },
        now
      )
    ).toBe(true)
  })

  it('now が opens より前 → 期間外', () => {
    expect(
      isWithinInstructorQuestionWindow(
        {
          opens: new Date('2026-04-12T00:00:00Z'),
          closes: new Date('2026-04-20T00:00:00Z'),
        },
        now
      )
    ).toBe(false)
  })

  it('now が closes より後 → 期間外', () => {
    expect(
      isWithinInstructorQuestionWindow(
        {
          opens: new Date('2026-04-01T00:00:00Z'),
          closes: new Date('2026-04-09T00:00:00Z'),
        },
        now
      )
    ).toBe(false)
  })

  it('now が closes と同時刻 → 期間内（境界値）', () => {
    expect(
      isWithinInstructorQuestionWindow(
        {
          opens: null,
          closes: now,
        },
        now
      )
    ).toBe(true)
  })

  it('now が opens と同時刻 → 期間内（境界値）', () => {
    expect(
      isWithinInstructorQuestionWindow(
        {
          opens: now,
          closes: null,
        },
        now
      )
    ).toBe(true)
  })
})

describe('nextInstructorQuestionBoundary', () => {
  const now = new Date('2026-06-24T12:00:00+09:00')
  const opens = new Date('2026-06-25T00:00:00+09:00')
  const closes = new Date('2026-06-30T00:00:00+09:00')

  it('開始前 → 次の境界は opens', () => {
    expect(nextInstructorQuestionBoundary({ opens, closes }, now)).toEqual(opens)
  })

  it('受付中（opens 済み・closes 前）→ 次の境界は closes', () => {
    const within = new Date('2026-06-26T00:00:00+09:00')
    expect(nextInstructorQuestionBoundary({ opens, closes }, within)).toEqual(closes)
  })

  it('終了後 → 境界なし（null）', () => {
    const after = new Date('2026-07-01T00:00:00+09:00')
    expect(nextInstructorQuestionBoundary({ opens, closes }, after)).toBeNull()
  })

  it('opens なし・closes 前 → 次の境界は closes', () => {
    expect(nextInstructorQuestionBoundary({ opens: null, closes }, now)).toEqual(closes)
  })

  it('closes なし・opens 済み → 境界なし（null）', () => {
    const within = new Date('2026-06-26T00:00:00+09:00')
    expect(nextInstructorQuestionBoundary({ opens, closes: null }, within)).toBeNull()
  })

  it('両方なし（制限なし）→ 境界なし（null）', () => {
    expect(nextInstructorQuestionBoundary({ opens: null, closes: null }, now)).toBeNull()
  })
})
