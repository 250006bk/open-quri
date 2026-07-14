/**
 * useInstructorQuestionAcceptance - 講義スコープの受付判定フック
 *
 * 講義詳細を取得して受付ウィンドウを算出し、現在時刻との比較で受付可否を返す。
 * 次の境界時刻（opens / closes）に now を自動更新するため、画面を開いたまま
 * 境界を跨いだ瞬間にも正しい状態に切り替わる。
 * コーススコープ（lectureSlug=null）や取得前の状態も型で区別して返すため、
 * 呼び出し側はこの値だけで送信制御を一元管理できる。
 */
import { useState, useMemo, useEffect } from 'react'
import { useApi } from '@/lib/api-context'
import {
  deriveInstructorQuestionWindow,
  isWithinInstructorQuestionWindow,
  nextInstructorQuestionBoundary,
} from '../utils/instructorQuestionWindow'

export type LectureAcceptanceStatus =
  | 'not_lecture_scope'
  | 'loading'
  | 'excluded'
  | 'outside_window'
  | 'within_window'

export function useInstructorQuestionAcceptance(params: {
  courseSlug: string | null
  lectureSlug: string | null
  windowDays: number | null
}): LectureAcceptanceStatus {
  const { courseSlug, lectureSlug, windowDays } = params
  const $api = useApi()

  const { data: lectureDetail } = $api.useQuery(
    'get',
    '/v1/courses/{course_slug}/lectures/{lecture_slug}',
    {
      params: {
        path: { course_slug: courseSlug!, lecture_slug: lectureSlug! },
      },
    },
    { enabled: !!courseSlug && !!lectureSlug }
  )

  // 境界を跨いだ瞬間に再評価するための現在時刻 state（常時 polling はしない）
  const [now, setNow] = useState(() => new Date())

  const status = useMemo((): LectureAcceptanceStatus => {
    if (!lectureSlug) return 'not_lecture_scope'
    if (!lectureDetail) return 'loading'
    if (lectureDetail.instructor_question_excluded === true) return 'excluded'
    const win = deriveInstructorQuestionWindow(lectureDetail, windowDays)
    return isWithinInstructorQuestionWindow(win, now) ? 'within_window' : 'outside_window'
  }, [lectureSlug, lectureDetail, windowDays, now])

  // 次の受付境界時刻に now を更新し、status を再評価する。
  // excluded や境界なしの場合は setTimeout を張らない。
  useEffect(() => {
    if (!lectureSlug || !lectureDetail) return
    if (lectureDetail.instructor_question_excluded === true) return
    const win = deriveInstructorQuestionWindow(lectureDetail, windowDays)
    const boundary = nextInstructorQuestionBoundary(win, now)
    if (boundary === null) return
    // setTimeout の上限（約24.8日）を超える遠い境界はその時点で再予約する
    const MAX_DELAY = 2_147_483_647
    const delay = Math.min(Math.max(boundary.getTime() - now.getTime(), 0), MAX_DELAY)
    const timer = setTimeout(() => setNow(new Date()), delay)
    return () => clearTimeout(timer)
  }, [lectureSlug, lectureDetail, windowDays, now])

  return status
}
