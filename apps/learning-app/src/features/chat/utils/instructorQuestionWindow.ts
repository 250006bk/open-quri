/**
 * 講義スコープの講師への質問受付期間を導出する純関数群。
 * バックエンドの判定ロジックをフロントエンドでミラーし、事前無効化と理由表示に使用する。
 */

/** 受付ウィンドウ（null は制限なしを表す） */
export type InstructorQuestionWindow = {
  opens: Date | null
  closes: Date | null
}

/**
 * 講義詳細とコースの既定受付日数から受付ウィンドウを導出する。
 *
 * - `instructor_question_opens_at` が設定されていればそれを使用。
 *   未設定かつ `windowDays != null` かつ `scheduled_at` があれば `scheduled_at` を開始日とする。
 * - `instructor_question_closes_at` が設定されていればそれを使用。
 *   未設定かつ `windowDays != null` かつ `scheduled_at` があれば `scheduled_at + windowDays日` を終了日とする。
 * - どちらも null の場合は制限なし（送信可）。
 */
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

/**
 * now 以降で受付可否が変わる次の境界時刻を返す（無ければ null）。
 * 開始前なら opens（開始で受付可になる）、受付中なら closes（終了で受付不可になる）。
 * 画面を開いたまま境界を跨いだときに状態を再評価するための setTimeout 予約に使う。
 */
export function nextInstructorQuestionBoundary(
  window: InstructorQuestionWindow,
  now: Date
): Date | null {
  if (window.opens !== null && now.getTime() < window.opens.getTime()) return window.opens
  if (window.closes !== null && now.getTime() < window.closes.getTime()) return window.closes
  return null
}
