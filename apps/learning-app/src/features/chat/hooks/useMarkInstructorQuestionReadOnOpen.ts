import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useClient } from '@/lib/api-context'
import type { InstructorQuestionEntry } from '../stores/chatStore'

/** スレッドを開いただけでは既読にせず、詳細パネルで回答を開いたときに一度だけ既読化する。 */
export function useMarkInstructorQuestionReadOnOpen(
  detailQuestion: InstructorQuestionEntry | null
): void {
  const client = useClient()
  const queryClient = useQueryClient()
  // 既読化 POST 済み/送信中の質問 ID（store の hydrate 状態に依存せず重複 POST を防ぐ）
  const readPostedRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    const questionId =
      detailQuestion?.status === 'closed' && detailQuestion.answerReadAt === null
        ? detailQuestion.id
        : null
    // eslint-disable-next-line react-you-might-not-need-an-effect/no-event-handler -- 詳細パネルは URL で開くため、クリックではなく表示に合わせてサーバーへ既読を同期する
    if (questionId === null || readPostedRef.current.has(questionId)) return
    readPostedRef.current.add(questionId)
    // POST は React state を更新しないので、unmount でもキャンセルしない
    client
      .POST('/v1/users/me/instructor-questions/{instructor_question_id}/read', {
        params: { path: { instructor_question_id: questionId } },
      })
      .then(({ error: readError, response }) => {
        // 204 と本文の無い 4xx/5xx は error で区別できないため、成否は response.ok で見る
        if (!response.ok) {
          console.error('講師質問の既読化に失敗しました', readError ?? response.status)
          readPostedRef.current.delete(questionId) // 失敗時は再試行できるよう解除
          return
        }
        // サイドバーのインボックス（未読ドット）を最新化
        queryClient.invalidateQueries({
          queryKey: ['get', '/v1/users/me/instructor-questions'],
        })
      })
      .catch((err) => {
        console.error('講師質問の既読化に失敗しました', err)
        readPostedRef.current.delete(questionId)
      })
  }, [detailQuestion, client, queryClient])
}
