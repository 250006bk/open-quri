/**
 * useMarkInstructorQuestionReadOnOpen - 講師回答の既読化フック
 *
 * 詳細パネルで開いている講師への質問が「回答済み（closed）かつ未読」のとき、回答を
 * サーバへ既読化する外部同期フック。パネルを開いた瞬間（= 引数の detailQuestion が
 * 該当質問になった瞬間）に一度だけ POST する。スレッドを開いただけ（パネル未オープン）
 * では発火しない。
 *
 * 重複 POST は useRef<Set<string>> で抑止し、store の hydrate 状態に依存しない。
 * POST は React state を更新しないため unmount でキャンセルせず、完了後の
 * インボックス無効化（未読ドット更新）と失敗時の再試行解除は常に実行する。
 */
import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useClient } from '@/lib/api-context'
import type { InstructorQuestionEntry } from '../stores/chatStore'

export function useMarkInstructorQuestionReadOnOpen(
  detailQuestion: InstructorQuestionEntry | null
): void {
  const client = useClient()
  const queryClient = useQueryClient()
  // 既読化 POST 済み/送信中の質問 ID（store の hydrate 状態に依存せず重複 POST を防ぐ）
  const readPostedRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    if (!detailQuestion || detailQuestion.status !== 'closed') return
    if (detailQuestion.answerReadAt !== null) return
    const questionId = detailQuestion.id
    if (readPostedRef.current.has(questionId)) return
    readPostedRef.current.add(questionId)
    client
      .POST('/v1/users/me/instructor-questions/{instructor_question_id}/read', {
        params: { path: { instructor_question_id: questionId } },
      })
      .then(({ error: readError, response }) => {
        // 既読化は 204（本文なし）成功。成否は response.ok で判定する
        // （204 と 4xx/5xx は error 本文が無く区別できないことがあるため）。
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
