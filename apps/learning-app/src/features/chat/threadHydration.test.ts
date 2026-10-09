import { beforeEach, describe, expect, it } from 'vitest'
import type { components } from '@quri/contracts/types'
import { useChatStore } from './stores/chatStore'
import { hydrateThreadFromServer } from './threadHydration'

type ServerThread = components['schemas']['ThreadDetail']

const serverThread: ServerThread = {
  id: 'thread-1',
  title: '質問',
  messages: [
    {
      id: 'message-1',
      role: 'assistant',
      content: '回答',
      citations: [],
      references: [],
      trace_steps: [],
      sent_at: '2026-08-08T00:00:00Z',
      feedback: 'good',
    },
  ],
  scope: { type: 'course', course_slug: 'ml-101' },
  instructor_questions: [
    {
      id: 'question-1',
      status: 'open',
      question_text: '講師への質問',
      answer_text: null,
      asked_at: '2026-08-08T01:00:00Z',
      answered_at: null,
      answer_read_at: null,
    },
  ],
}

describe('hydrateThreadFromServer', () => {
  beforeEach(() => {
    useChatStore.setState({ threads: new Map(), pendingRedirects: new Map() })
  })

  it('メッセージ・スコープ・講師への質問をまとめて復元する', () => {
    hydrateThreadFromServer(serverThread.id, serverThread)

    const thread = useChatStore.getState().threads.get(serverThread.id)
    expect(thread?.messages[0]).toMatchObject({ id: 'message-1', feedback: 'good' })
    expect(thread?.scope).toMatchObject({ type: 'course', courseSlug: 'ml-101' })
    expect(thread?.instructorQuestions[0]).toMatchObject({
      id: 'question-1',
      questionText: '講師への質問',
    })
  })

  it('引用の言語版・revision を復元し、別言語へ選び直さない', () => {
    hydrateThreadFromServer('thread-2', {
      ...serverThread,
      id: 'thread-2',
      messages: [
        {
          ...serverThread.messages[0]!,
          citations: [
            {
              source_type: 'material',
              media_type: 'application/pdf',
              title: 'Slides',
              excerpt: '抜粋',
              material_id: 'mat-1',
              document_type: 'file',
              document_id: 'doc-en',
              document_locale: 'en',
              revision_id: 'rev-1',
              page_number: 3,
            },
          ],
        },
      ],
    })

    expect(
      useChatStore.getState().threads.get('thread-2')?.messages[0]?.citations?.[0]
    ).toMatchObject({
      materialId: 'mat-1',
      documentId: 'doc-en',
      documentLocale: 'en',
      revisionId: 'rev-1',
    })
  })

  it('既存のストア状態は上書きしない', () => {
    useChatStore.getState().hydrateThread(serverThread.id, [], null, [])

    hydrateThreadFromServer(serverThread.id, serverThread)

    expect(useChatStore.getState().threads.get(serverThread.id)?.messages).toEqual([])
  })
})
