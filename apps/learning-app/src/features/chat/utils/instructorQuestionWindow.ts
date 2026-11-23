// 事前無効化と理由表示のため、バックエンドの受付期間の判定をミラーする

/** 受付ウィンドウ（null は制限なしを表す） */
export type InstructorQuestionWindow = {
  opens: Date | null
  closes: Date | null
}

export function deriveInstructorQuestionWindow(
  lecture: {
    scheduled_at?: string | null
    instructor_question_opens_at?: string | null
    instructor_question_closes_at?: string | null
  },
  windowDays: number | null | undefined
): InstructorQuestionWindow {
  const scheduledAt = lecture.scheduled_at != null ? new Date(lecture.scheduled_at) : null

  const opens =
    lecture.instructor_question_opens_at != null
      ? new Date(lecture.instructor_question_opens_at)
      : windowDays != null && scheduledAt != null
        ? scheduledAt
        : null

  const closes =
    lecture.instructor_question_closes_at != null
      ? new Date(lecture.instructor_question_closes_at)
      : windowDays != null && scheduledAt != null
        ? new Date(scheduledAt.getTime() + windowDays * 86400000)
        : null

  return { opens, closes }
}

/** 指定日時が受付ウィンドウ内かどうかを判定する */
export function isWithinInstructorQuestionWindow(
  window: InstructorQuestionWindow,
  now: Date
): boolean {
  return (
    (window.opens === null || now.getTime() >= window.opens.getTime()) &&
    (window.closes === null || now.getTime() <= window.closes.getTime())
  )
}

/** 画面を開いたまま境界を跨いだときに再評価するため、now 以降で受付可否が変わる次の時刻を返す。 */
export function nextInstructorQuestionBoundary(
  window: InstructorQuestionWindow,
  now: Date
): Date | null {
  if (window.opens !== null && now.getTime() < window.opens.getTime()) return window.opens
  if (window.closes !== null && now.getTime() < window.closes.getTime()) return window.closes
  return null
}
