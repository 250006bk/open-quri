import type { components } from '@quri/contracts/types'
import type { ScopeRef } from '@/features/context'
import { serverCitationToItem } from './messageView'
import { mapServerTraceSteps, useChatStore, type InstructorQuestionEntry } from './stores/chatStore'

type ServerThread = components['schemas']['ThreadDetail']
type ServerScope = NonNullable<ServerThread['scope']>
type ServerInstructorQuestion = components['schemas']['InstructorQuestionThreadItem']

export function mapServerScope(scope: ServerScope): ScopeRef {
  if (scope.type === 'course') {
    return { type: 'course', courseSlug: scope.course_slug, label: scope.course_slug }
  }
  return {
    type: 'lecture',
    courseSlug: scope.course_slug,
    lectureSlug: scope.lecture_slug,
    label: scope.lecture_slug,
  }
}

export function mapServerInstructorQuestion(
  question: ServerInstructorQuestion
): InstructorQuestionEntry {
  return {
    id: question.id,
    status: question.status,
    questionText: question.question_text,
    answerText: question.answer_text,
    askedAt: new Date(question.asked_at).getTime(),
    answeredAt: question.answered_at ? new Date(question.answered_at).getTime() : null,
    answerReadAt: question.answer_read_at ? new Date(question.answer_read_at).getTime() : null,
  }
}

export function hydrateThreadFromServer(threadId: string, thread: ServerThread): void {
  const store = useChatStore.getState()
  if (store.threads.has(threadId)) return

  store.hydrateThread(
    threadId,
    thread.messages.map((message) => ({
      id: message.id,
      role: message.role,
      content: message.content,
      timestamp: new Date(message.sent_at).getTime(),
      feedback: message.feedback,
      sequenceId: message.sequence_id ?? null,
      parentSequenceId: message.parent_sequence_id ?? null,
      siblingIndex: message.sibling_index ?? null,
      siblingCount: message.sibling_count ?? null,
      siblingSequenceIds: message.sibling_ids ?? [],
      ...(message.citations?.length > 0 && {
        citations: message.citations.map((citation) => ({
          ...serverCitationToItem(citation),
          sourceType: citation.source_type,
          mediaType: citation.media_type,
        })),
      }),
      ...(message.trace_steps?.length && {
        traceSteps: mapServerTraceSteps(message.trace_steps),
      }),
    })),
    thread.scope ? mapServerScope(thread.scope) : null,
    (thread.instructor_questions ?? []).map(mapServerInstructorQuestion),
    thread.current_leaf_sequence_id ?? null
  )
}
