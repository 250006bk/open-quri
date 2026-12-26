import { describe, it, expect, beforeEach } from 'vitest'
import { useChatStore } from './chatStore'

describe('chatStore', () => {
  beforeEach(() => {
    useChatStore.setState({
      threads: new Map(),
    })
  })

  describe('threads Map', () => {
    it('setMessages でスレッドにメッセージをセットできる（status は idle）', () => {
      const messages = [
        { id: 'msg-1', role: 'user' as const, content: 'テスト', timestamp: Date.now() },
      ]

      useChatStore.getState().setMessages('thread-1', messages)

      const entry = useChatStore.getState().threads.get('thread-1')!
      expect(entry.status).toBe('idle')
      expect(entry.messages).toEqual(messages)
    })

    it('setThreadStatus でスレッドのステータスを更新できる', () => {
      useChatStore
        .getState()
        .setMessages('thread-1', [
          { id: 'msg-1', role: 'user', content: 'test', timestamp: Date.now() },
        ])

      useChatStore.getState().setThreadStatus('thread-1', 'streaming')

      expect(useChatStore.getState().threads.get('thread-1')!.status).toBe('streaming')
    })

    it('setThreadStatus は存在しないスレッドでは何もしない', () => {
      useChatStore.getState().setThreadStatus('non-existent', 'streaming')

      expect(useChatStore.getState().threads.size).toBe(0)
    })

    it('appendMessage でスレッドの末尾にメッセージを追加できる', () => {
      const msg1 = { id: 'msg-1', role: 'user' as const, content: 'hello', timestamp: 1000 }
      const msg2 = {
        id: 'msg-2',
        role: 'assistant' as const,
        content: 'hi',
        timestamp: 2000,
      }

      useChatStore.getState().setMessages('thread-1', [msg1])
      useChatStore.getState().appendMessage('thread-1', msg2)

      const msgs = useChatStore.getState().threads.get('thread-1')!.messages
      expect(msgs).toHaveLength(2)
      expect(msgs[1]).toEqual(msg2)
    })

    it('appendMessage はスレッドが存在しない場合は新規作成する', () => {
      const msg = { id: 'msg-1', role: 'user' as const, content: 'hello', timestamp: 1000 }

      useChatStore.getState().appendMessage('new-thread', msg)

      const entry = useChatStore.getState().threads.get('new-thread')!
      expect(entry.status).toBe('idle')
      expect(entry.messages).toEqual([msg])
    })

    it('confirmThread で requestToken のエントリを threadId に移動する', () => {
      const messages = [
        { id: 'msg-1', role: 'user' as const, content: 'テスト', timestamp: Date.now() },
      ]
      useChatStore.getState().setMessages('req-123', messages)
      useChatStore.getState().setThreadStatus('req-123', 'streaming')

      useChatStore.getState().confirmThread('req-123', 'server-thread-abc')

      expect(useChatStore.getState().threads.has('req-123')).toBe(false)
      const entry = useChatStore.getState().threads.get('server-thread-abc')!
      expect(entry.messages).toEqual(messages)
      expect(entry.status).toBe('streaming')
    })

    it('confirmThread は存在しない requestToken では何もしない', () => {
      useChatStore.getState().confirmThread('non-existent', 'server-thread')

      expect(useChatStore.getState().threads.size).toBe(0)
    })

    it('startAssistantMessage で引数の messageId を採用して空のアシスタントメッセージが追加される', () => {
      useChatStore
        .getState()
        .setMessages('thread-1', [
          { id: 'msg-1', role: 'user', content: 'test', timestamp: Date.now() },
        ])

      const msgId = useChatStore.getState().startAssistantMessage('thread-1', 'sse-message-id-1')

      // BE から start.messageId として配信された値がそのまま assistant message.id に採用される
      expect(msgId).toBe('sse-message-id-1')
      const msgs = useChatStore.getState().threads.get('thread-1')!.messages
      expect(msgs).toHaveLength(2)
      expect(msgs[1].id).toBe('sse-message-id-1')
      expect(msgs[1].role).toBe('assistant')
      expect(msgs[1].content).toBe('')
    })

    it('startAssistantMessage はスレッドが存在しない場合は何もしない', () => {
      const msgId = useChatStore.getState().startAssistantMessage('non-existent', 'm-xxx')

      // 引数の messageId はそのまま返すが、スレッドエントリは作らない（既存の no-op 挙動）
      expect(msgId).toBe('m-xxx')
      expect(useChatStore.getState().threads.has('non-existent')).toBe(false)
    })

    it('startAssistantMessage は引数の messageId をそのまま採用する（BE 発行 ID を尊重する）', () => {
      useChatStore
        .getState()
        .setMessages('thread-1', [
          { id: 'msg-1', role: 'user', content: 'test', timestamp: Date.now() },
        ])

      const returned1 = useChatStore.getState().startAssistantMessage('thread-1', 'sse-id-abc')
      const firstAssistant = useChatStore.getState().threads.get('thread-1')!.messages.at(-1)!
      expect(returned1).toBe('sse-id-abc')
      expect(firstAssistant.id).toBe('sse-id-abc')
      expect(firstAssistant.role).toBe('assistant')

      const returned2 = useChatStore.getState().startAssistantMessage('thread-1', 'sse-id-xyz')
      const secondAssistant = useChatStore.getState().threads.get('thread-1')!.messages.at(-1)!
      expect(returned2).toBe('sse-id-xyz')
      expect(secondAssistant.id).toBe('sse-id-xyz')
    })

    it('appendDelta でアシスタントメッセージに追記される', () => {
      useChatStore
        .getState()
        .setMessages('thread-1', [
          { id: 'msg-1', role: 'user', content: 'test', timestamp: Date.now() },
        ])
      useChatStore.getState().startAssistantMessage('thread-1', 'msg-assist-1')

      useChatStore.getState().appendDelta('thread-1', 'こんにちは')
      useChatStore.getState().appendDelta('thread-1', '、世界')

      const msgs = useChatStore.getState().threads.get('thread-1')!.messages
      expect(msgs[msgs.length - 1].content).toBe('こんにちは、世界')
    })

    it('appendDelta はスレッドが存在しない場合は何もしない', () => {
      useChatStore.getState().appendDelta('non-existent', 'should be ignored')

      expect(useChatStore.getState().threads.has('non-existent')).toBe(false)
    })

    it('appendDelta は末尾が assistant でない場合は何もしない', () => {
      useChatStore
        .getState()
        .setMessages('thread-1', [
          { id: 'msg-1', role: 'user', content: 'test', timestamp: Date.now() },
        ])

      useChatStore.getState().appendDelta('thread-1', 'should be ignored')

      const msgs = useChatStore.getState().threads.get('thread-1')!.messages
      expect(msgs).toHaveLength(1)
      expect(msgs[0].content).toBe('test')
    })
  })

  describe('chat message editing', () => {
    it('tracks one active editor per thread', () => {
      useChatStore.getState().setMessages('thread-1', [
        { id: 'msg-1', role: 'user', content: 'first', timestamp: 1000 },
        { id: 'msg-2', role: 'assistant', content: 'answer', timestamp: 2000 },
      ])

      useChatStore.getState().startEditing('thread-1', 'msg-1')
      expect(useChatStore.getState().threads.get('thread-1')!.editingMessageId).toBe('msg-1')

      useChatStore.getState().startEditing('thread-1', 'msg-2')
      expect(useChatStore.getState().threads.get('thread-1')!.editingMessageId).toBe('msg-2')

      useChatStore.getState().cancelEditing('thread-1')
      expect(useChatStore.getState().threads.get('thread-1')!.editingMessageId).toBeNull()
    })

    it('applyOptimisticEdit removes the edited sequence tail and appends the replacement user message', () => {
      useChatStore.getState().setMessages('thread-1', [
        {
          id: 'u-1',
          role: 'user',
          content: 'old question',
          timestamp: 1000,
          sequenceId: 'seq-1',
          siblingIndex: 0,
          siblingCount: 2,
        },
        {
          id: 'a-1',
          role: 'assistant',
          content: 'old answer',
          timestamp: 2000,
          sequenceId: 'seq-1',
        },
        {
          id: 'u-2',
          role: 'user',
          content: 'follow up',
          timestamp: 3000,
          sequenceId: 'seq-2',
        },
      ])
      useChatStore.getState().startEditing('thread-1', 'u-1')

      useChatStore.getState().applyOptimisticEdit('thread-1', 'u-1', {
        id: 'u-new',
        role: 'user',
        content: 'edited question',
        timestamp: 4000,
        references: [{ type: 'material', materialId: 'mat-1', label: 'Material 1' }],
      })

      const entry = useChatStore.getState().threads.get('thread-1')!
      expect(entry.editingMessageId).toBeNull()
      expect(entry.error).toBeNull()
      expect(entry.streamingPhase).toBeNull()
      expect(entry.toolSteps).toEqual([])
      expect(entry.messages).toEqual([
        {
          id: 'u-new',
          role: 'user',
          content: 'edited question',
          timestamp: 4000,
          references: [{ type: 'material', materialId: 'mat-1', label: 'Material 1' }],
        },
      ])
    })
  })

  describe('scope management', () => {
    it('setMessages で初期化されたスレッドは scope: null, references: [] を持つ', () => {
      useChatStore
        .getState()
        .setMessages('thread-1', [
          { id: 'msg-1', role: 'user', content: 'test', timestamp: Date.now() },
        ])

      const entry = useChatStore.getState().threads.get('thread-1')!
      expect(entry.scope).toBeNull()
      expect(entry.references).toEqual([])
    })

    it('setScope でスレッドのスコープを設定できる', () => {
      useChatStore
        .getState()
        .setMessages('thread-1', [
          { id: 'msg-1', role: 'user', content: 'test', timestamp: Date.now() },
        ])

      useChatStore.getState().setScope('thread-1', {
        type: 'course',
        courseSlug: 'intro-to-ml',
        label: '機械学習入門',
      })

      expect(useChatStore.getState().threads.get('thread-1')!.scope).toEqual({
        type: 'course',
        courseSlug: 'intro-to-ml',
        label: '機械学習入門',
      })
    })

    it('setScope(null) でスコープを解除できる', () => {
      useChatStore
        .getState()
        .setMessages('thread-1', [
          { id: 'msg-1', role: 'user', content: 'test', timestamp: Date.now() },
        ])

      useChatStore.getState().setScope('thread-1', {
        type: 'course',
        courseSlug: 'intro-to-ml',
        label: '機械学習入門',
      })
      useChatStore.getState().setScope('thread-1', null)

      expect(useChatStore.getState().threads.get('thread-1')!.scope).toBeNull()
    })

    it('setScope は存在しないスレッドでは何もしない', () => {
      useChatStore.getState().setScope('non-existent', {
        type: 'course',
        courseSlug: 'intro-to-ml',
        label: '機械学習入門',
      })

      expect(useChatStore.getState().threads.size).toBe(0)
    })
  })

  describe('instructor questions', () => {
    const instructorQuestion = {
      id: 'iq-1',
      status: 'open' as const,
      questionText: '講師に確認したいです',
      answerText: null,
      askedAt: 1000,
      answeredAt: null,
      answerReadAt: null,
    }

    it('setMessages で初期化されたスレッドは instructorQuestions: [] を持つ', () => {
      useChatStore
        .getState()
        .setMessages('thread-1', [
          { id: 'msg-1', role: 'user', content: 'test', timestamp: Date.now() },
        ])

      expect(useChatStore.getState().threads.get('thread-1')!.instructorQuestions).toEqual([])
    })

    it('hydrateThread でサーバ復元済みの講師質問を保持できる', () => {
      const messages = [{ id: 'msg-1', role: 'user' as const, content: 'test', timestamp: 1000 }]
      const closedQuestion = {
        ...instructorQuestion,
        id: 'iq-closed',
        status: 'closed' as const,
        answerText: '講師の回答',
        answeredAt: 2000,
      }

      useChatStore
        .getState()
        .hydrateThread(
          'thread-1',
          messages,
          { type: 'course', courseSlug: 'intro-to-ml', label: '機械学習入門' },
          [closedQuestion]
        )

      const entry = useChatStore.getState().threads.get('thread-1')!
      expect(entry.messages).toEqual(messages)
      expect(entry.instructorQuestions).toEqual([closedQuestion])
    })

    it('addInstructorQuestion で既存スレッドに講師質問を追加できる', () => {
      useChatStore
        .getState()
        .setMessages('thread-1', [
          { id: 'msg-1', role: 'user', content: 'test', timestamp: Date.now() },
        ])

      useChatStore.getState().addInstructorQuestion('thread-1', instructorQuestion)

      expect(useChatStore.getState().threads.get('thread-1')!.instructorQuestions).toEqual([
        instructorQuestion,
      ])
    })

    it('addInstructorQuestion は存在しないスレッドでは何もしない', () => {
      useChatStore.getState().addInstructorQuestion('non-existent', instructorQuestion)

      expect(useChatStore.getState().threads.size).toBe(0)
    })
  })

  describe('addCitation', () => {
    it('最後のアシスタントメッセージに引用元を追加できる', () => {
      useChatStore
        .getState()
        .setMessages('thread-1', [
          { id: 'msg-1', role: 'user', content: 'test', timestamp: Date.now() },
        ])
      useChatStore.getState().startAssistantMessage('thread-1', 'msg-assist-cite')

      useChatStore.getState().addCitation('thread-1', {
        sourceType: 'material',
        mediaType: 'pdf',
        title: 'Transformer入門',
        excerpt: 'Attention機構の詳細',
        materialId: 'mat-1',
        pageNumber: 15,
      })

      const msgs = useChatStore.getState().threads.get('thread-1')!.messages
      const last = msgs[msgs.length - 1]
      expect(last.role).toBe('assistant')
      expect(last.citations).toHaveLength(1)
      expect(last.citations![0]).toEqual({
        sourceType: 'material',
        mediaType: 'pdf',
        title: 'Transformer入門',
        excerpt: 'Attention機構の詳細',
        materialId: 'mat-1',
        pageNumber: 15,
      })
    })

    it('メッセージが存在しない場合は何もしない', () => {
      // スレッド自体を作らずに addCitation を呼ぶ
      useChatStore.getState().addCitation('non-existent', {
        sourceType: 'material',
        mediaType: 'pdf',
        title: 'タイトル',
        excerpt: '抜粋',
        materialId: 'mat-1',
      })

      expect(useChatStore.getState().threads.has('non-existent')).toBe(false)
    })

    it('最後のメッセージがユーザーメッセージの場合は何もしない', () => {
      useChatStore
        .getState()
        .setMessages('thread-1', [
          { id: 'msg-1', role: 'user', content: 'test', timestamp: Date.now() },
        ])

      useChatStore.getState().addCitation('thread-1', {
        sourceType: 'material',
        mediaType: 'pdf',
        title: 'タイトル',
        excerpt: '抜粋',
        materialId: 'mat-1',
      })

      const msgs = useChatStore.getState().threads.get('thread-1')!.messages
      expect(msgs).toHaveLength(1)
      expect(msgs[0].citations).toBeUndefined()
    })

    it('同一メッセージに複数の引用元を追記できる', () => {
      useChatStore
        .getState()
        .setMessages('thread-1', [
          { id: 'msg-1', role: 'user', content: 'test', timestamp: Date.now() },
        ])
      useChatStore.getState().startAssistantMessage('thread-1', 'msg-assist-multi')

      useChatStore.getState().addCitation('thread-1', {
        sourceType: 'material',
        mediaType: 'pdf',
        title: '教材A',
        excerpt: '抜粋A',
        materialId: 'mat-a',
        pageNumber: 1,
      })
      useChatStore.getState().addCitation('thread-1', {
        sourceType: 'material',
        mediaType: 'pdf',
        title: '教材B',
        excerpt: '抜粋B',
        materialId: 'mat-b',
      })

      const msgs = useChatStore.getState().threads.get('thread-1')!.messages
      const last = msgs[msgs.length - 1]
      expect(last.citations).toHaveLength(2)
      expect(last.citations![0].title).toBe('教材A')
      expect(last.citations![1].title).toBe('教材B')
    })
  })

  describe('removeLastEmptyAssistantMessage', () => {
    it('空の assistant メッセージを削除する', () => {
      useChatStore
        .getState()
        .setMessages('thread-1', [
          { id: 'msg-1', role: 'user', content: 'test', timestamp: Date.now() },
        ])
      useChatStore.getState().startAssistantMessage('thread-1', 'msg-assist-empty')

      useChatStore.getState().removeLastEmptyAssistantMessage('thread-1')

      const msgs = useChatStore.getState().threads.get('thread-1')!.messages
      expect(msgs).toHaveLength(1)
      expect(msgs[0].role).toBe('user')
    })

    it('content がある assistant メッセージは削除しない', () => {
      useChatStore
        .getState()
        .setMessages('thread-1', [
          { id: 'msg-1', role: 'user', content: 'test', timestamp: Date.now() },
        ])
      useChatStore.getState().startAssistantMessage('thread-1', 'msg-assist-partial')
      useChatStore.getState().appendDelta('thread-1', '途中まで生成')

      useChatStore.getState().removeLastEmptyAssistantMessage('thread-1')

      const msgs = useChatStore.getState().threads.get('thread-1')!.messages
      expect(msgs).toHaveLength(2)
      expect(msgs[1].content).toBe('途中まで生成')
    })

    it('最後のメッセージが user の場合は何もしない', () => {
      useChatStore
        .getState()
        .setMessages('thread-1', [
          { id: 'msg-1', role: 'user', content: 'test', timestamp: Date.now() },
        ])

      useChatStore.getState().removeLastEmptyAssistantMessage('thread-1')

      const msgs = useChatStore.getState().threads.get('thread-1')!.messages
      expect(msgs).toHaveLength(1)
    })

    it('存在しないスレッドでは何もしない', () => {
      useChatStore.getState().removeLastEmptyAssistantMessage('non-existent')

      expect(useChatStore.getState().threads.size).toBe(0)
    })
  })

  describe('setMessageFeedback', () => {
    it('該当メッセージの feedback を good/bad/null に更新できる', () => {
      useChatStore.getState().setMessages('thread-1', [
        { id: 'msg-1', role: 'user', content: '質問', timestamp: 1000 },
        { id: 'msg-2', role: 'assistant', content: '回答', timestamp: 2000, feedback: null },
      ])

      useChatStore.getState().setMessageFeedback('thread-1', 'msg-2', 'good')
      expect(useChatStore.getState().threads.get('thread-1')!.messages[1].feedback).toBe('good')

      useChatStore.getState().setMessageFeedback('thread-1', 'msg-2', 'bad')
      expect(useChatStore.getState().threads.get('thread-1')!.messages[1].feedback).toBe('bad')

      useChatStore.getState().setMessageFeedback('thread-1', 'msg-2', null)
      expect(useChatStore.getState().threads.get('thread-1')!.messages[1].feedback).toBeNull()
    })

    it('存在しないスレッドでは何もしない', () => {
      useChatStore.getState().setMessageFeedback('non-existent', 'msg-1', 'good')
      expect(useChatStore.getState().threads.size).toBe(0)
    })

    it('存在しない messageId では何もしない（他メッセージは影響なし）', () => {
      useChatStore
        .getState()
        .setMessages('thread-1', [
          { id: 'msg-1', role: 'assistant', content: 'a', timestamp: 1000, feedback: 'good' },
        ])

      useChatStore.getState().setMessageFeedback('thread-1', 'missing', 'bad')

      expect(useChatStore.getState().threads.get('thread-1')!.messages[0].feedback).toBe('good')
    })
  })

  describe('reference management', () => {
    it('addReference でスレッドに参照を追加できる', () => {
      useChatStore
        .getState()
        .setMessages('thread-1', [
          { id: 'msg-1', role: 'user', content: 'test', timestamp: Date.now() },
        ])

      useChatStore.getState().addReference('thread-1', {
        type: 'material',
        materialId: 'mat-1',
        label: '教材1',
      })

      const refs = useChatStore.getState().threads.get('thread-1')!.references
      expect(refs).toHaveLength(1)
      expect(refs[0]).toEqual({ type: 'material', materialId: 'mat-1', label: '教材1' })
    })

    it('addReference は固定先を特定できない教材参照（documentId: null）を添付状態に入れない', () => {
      useChatStore
        .getState()
        .setMessages('thread-1', [
          { id: 'msg-1', role: 'user', content: 'test', timestamp: Date.now() },
        ])

      useChatStore.getState().addReference('thread-1', {
        type: 'material',
        materialId: 'mat-1',
        documentId: null,
        label: '旧ノート',
      })

      expect(useChatStore.getState().threads.get('thread-1')!.references).toEqual([])
    })

    it('addReference は存在しないスレッドでは何もしない', () => {
      useChatStore.getState().addReference('non-existent', {
        type: 'material',
        materialId: 'mat-1',
        label: '教材1',
      })

      expect(useChatStore.getState().threads.size).toBe(0)
    })

    it('removeReference で materialId を指定して参照を削除できる', () => {
      useChatStore
        .getState()
        .setMessages('thread-1', [
          { id: 'msg-1', role: 'user', content: 'test', timestamp: Date.now() },
        ])

      useChatStore.getState().addReference('thread-1', {
        type: 'material',
        materialId: 'mat-1',
        label: '教材1',
      })
      useChatStore.getState().addReference('thread-1', {
        type: 'material',
        materialId: 'mat-2',
        label: '教材2',
      })

      useChatStore.getState().removeReference('thread-1', 'mat-1')

      const refs = useChatStore.getState().threads.get('thread-1')!.references
      expect(refs).toHaveLength(1)
      expect(refs[0]).toEqual({ type: 'material', materialId: 'mat-2', label: '教材2' })
    })

    it('removeReference で probingResultId を指定して参照を削除できる', () => {
      useChatStore
        .getState()
        .setMessages('thread-1', [
          { id: 'msg-1', role: 'user', content: 'test', timestamp: Date.now() },
        ])

      useChatStore.getState().addReference('thread-1', {
        type: 'probing_result',
        probingResultId: 'pr-1',
        label: '理解度チェック #1',
      })

      useChatStore.getState().removeReference('thread-1', 'pr-1')

      expect(useChatStore.getState().threads.get('thread-1')!.references).toHaveLength(0)
    })

    it('removeReference は存在しないスレッドでは何もしない', () => {
      useChatStore.getState().removeReference('non-existent', 'mat-1')

      expect(useChatStore.getState().threads.size).toBe(0)
    })

    it('confirmThread で scope と references が引き継がれる', () => {
      useChatStore
        .getState()
        .setMessages('req-token', [
          { id: 'msg-1', role: 'user', content: 'test', timestamp: Date.now() },
        ])
      useChatStore.getState().setScope('req-token', {
        type: 'lecture',
        courseSlug: 'intro-to-ml',
        lectureSlug: 'nn-basics',
        label: 'NN入門',
      })
      useChatStore.getState().addReference('req-token', {
        type: 'material',
        materialId: 'mat-1',
        label: '教材1',
      })

      useChatStore.getState().confirmThread('req-token', 'server-thread-id')

      const entry = useChatStore.getState().threads.get('server-thread-id')!
      expect(entry.scope).toEqual({
        type: 'lecture',
        courseSlug: 'intro-to-ml',
        lectureSlug: 'nn-basics',
        label: 'NN入門',
      })
      expect(entry.references).toEqual([{ type: 'material', materialId: 'mat-1', label: '教材1' }])
    })
  })

  describe('finalizeTraceSteps', () => {
    it('toolSteps を最後の assistant メッセージの traceSteps に確定し、streaming 状態をリセットする', () => {
      const userMsg = { id: 'u-1', role: 'user' as const, content: '質問', timestamp: 1 }
      const assistantMsg = {
        id: 'a-1',
        role: 'assistant' as const,
        content: '回答',
        timestamp: 2,
      }
      useChatStore.getState().setMessages('thread-1', [userMsg, assistantMsg])
      useChatStore.getState().setStreamingPhase('thread-1', 'generating')
      useChatStore.getState().addToolStep('thread-1', {
        toolCallId: 'call_1',
        toolName: 'search_materials',
        status: 'completed',
        input: { query: '逆伝播' },
        output: { results: [] },
      })

      useChatStore.getState().finalizeTraceSteps('thread-1')

      const entry = useChatStore.getState().threads.get('thread-1')!
      expect(entry.toolSteps).toEqual([])
      expect(entry.streamingPhase).toBeNull()
      const last = entry.messages[entry.messages.length - 1]
      expect(last.traceSteps).toEqual([
        {
          type: 'tool_call',
          toolCallId: 'call_1',
          toolName: 'search_materials',
          status: 'completed',
          input: { query: '逆伝播' },
          output: { results: [] },
        },
      ])
    })

    it('thought と tool を到着順のまま traceSteps に確定する', () => {
      useChatStore.getState().setMessages('thread-1', [
        { id: 'u-1', role: 'user' as const, content: 'q', timestamp: 1 },
        { id: 'a-1', role: 'assistant' as const, content: 'a', timestamp: 2 },
      ])
      useChatStore.getState().appendReasoningDelta('thread-1', 'r1', '検索しよう')
      useChatStore.getState().addToolStep('thread-1', {
        toolCallId: 'call_1',
        toolName: 'search_materials',
        status: 'completed',
      })
      useChatStore.getState().appendReasoningDelta('thread-1', 'r2', 'まとめよう')

      useChatStore.getState().finalizeTraceSteps('thread-1')

      const entry = useChatStore.getState().threads.get('thread-1')!
      const last = entry.messages[entry.messages.length - 1]
      // GET /v1/threads/{id} が返す trace_steps と同じ並び（サーバのイベント順）
      expect(last.traceSteps).toEqual([
        { type: 'thought', content: '検索しよう' },
        {
          type: 'tool_call',
          toolCallId: 'call_1',
          toolName: 'search_materials',
          status: 'completed',
          input: undefined,
          output: undefined,
        },
        { type: 'thought', content: 'まとめよう' },
      ])
    })

    it('同一 reasoning ブロックの delta は 1 件の thought に連結する', () => {
      useChatStore.getState().setMessages('thread-1', [
        { id: 'u-1', role: 'user' as const, content: 'q', timestamp: 1 },
        { id: 'a-1', role: 'assistant' as const, content: 'a', timestamp: 2 },
      ])
      useChatStore.getState().appendReasoningDelta('thread-1', 'r1', '前半')
      useChatStore.getState().appendReasoningDelta('thread-1', 'r1', '後半')

      useChatStore.getState().finalizeTraceSteps('thread-1')

      const entry = useChatStore.getState().threads.get('thread-1')!
      const last = entry.messages[entry.messages.length - 1]
      expect(last.traceSteps).toEqual([{ type: 'thought', content: '前半後半' }])
    })

    it('toolSteps が空でも streamingPhase を null にする（ツール呼び出しなしの完了パス）', () => {
      useChatStore.getState().setMessages('thread-1', [
        { id: 'u-1', role: 'user' as const, content: 'q', timestamp: 1 },
        { id: 'a-1', role: 'assistant' as const, content: 'a', timestamp: 2 },
      ])
      useChatStore.getState().setStreamingPhase('thread-1', 'generating')

      useChatStore.getState().finalizeTraceSteps('thread-1')

      const entry = useChatStore.getState().threads.get('thread-1')!
      expect(entry.streamingPhase).toBeNull()
      const last = entry.messages[entry.messages.length - 1]
      expect(last.traceSteps).toBeUndefined()
    })

    it('既存の traceSteps（途中フェーズで設定済み）は破壊せず追記する', () => {
      const existingTrace = [{ type: 'thought' as const, content: '考えた内容' }]
      useChatStore.getState().setMessages('thread-1', [
        { id: 'u-1', role: 'user' as const, content: 'q', timestamp: 1 },
        {
          id: 'a-1',
          role: 'assistant' as const,
          content: 'a',
          timestamp: 2,
          traceSteps: existingTrace,
        },
      ])
      useChatStore.getState().addToolStep('thread-1', {
        toolCallId: 'call_1',
        toolName: 'search_materials',
        status: 'completed',
      })

      useChatStore.getState().finalizeTraceSteps('thread-1')

      const entry = useChatStore.getState().threads.get('thread-1')!
      const last = entry.messages[entry.messages.length - 1]
      expect(last.traceSteps).toHaveLength(2)
      expect(last.traceSteps?.[0]).toEqual({ type: 'thought', content: '考えた内容' })
      expect(last.traceSteps?.[1]).toMatchObject({
        type: 'tool_call',
        toolCallId: 'call_1',
        toolName: 'search_materials',
      })
    })
  })

  it('finalizeTraceSteps は、回答が残らなかったら、最後に終わったツールまでを質問に付ける', () => {
    const store = useChatStore.getState()
    store.setMessages('thread-1', [
      { id: 'u-1', role: 'user' as const, content: 'q', timestamp: 1 },
    ])
    const completed = {
      toolCallId: 'done',
      toolName: 'update_project',
      status: 'completed' as const,
    }
    store.appendReasoningDelta('thread-1', 'r1', '変えよう')
    store.addToolStep('thread-1', completed)
    store.appendReasoningDelta('thread-1', 'r2', '途中の思考')
    store.addToolStep('thread-1', {
      toolCallId: 'running',
      toolName: 'search_materials',
      status: 'running',
    })

    store.finalizeTraceSteps('thread-1')

    const [question] = useChatStore.getState().threads.get('thread-1')!.messages
    expect(question.traceSteps).toEqual([
      { type: 'thought', content: '変えよう' },
      { type: 'tool_call', ...completed, input: undefined, output: undefined },
    ])
  })

  describe('settleInterruptedTrace', () => {
    it.each(['user', 'assistant'] as const)(
      '途切れたストリームの下書きから、最後に終わったツールまでを最後の %s メッセージに残し、残りを破棄する',
      (role) => {
        const store = useChatStore.getState()
        store.setMessages('thread-1', [{ id: 'm-1', role, content: 'x', timestamp: 1 }])
        const completed = {
          toolCallId: 'done',
          toolName: 'update_project',
          status: 'completed' as const,
        }
        store.addToolStep('thread-1', completed)
        store.appendReasoningDelta('thread-1', 'r1', '中断された思考')
        store.addToolStep('thread-1', {
          toolCallId: 'running',
          toolName: 'search_materials',
          status: 'running',
        })
        store.setStreamingPhase('thread-1', 'tool')

        store.settleInterruptedTrace('thread-1')

        const entry = useChatStore.getState().threads.get('thread-1')!
        expect(entry.messages[0].traceSteps).toEqual([
          { type: 'tool_call', ...completed, input: undefined, output: undefined },
        ])
        expect(entry.traceDraft).toEqual([])
        expect(entry.toolSteps).toEqual([])
        expect(entry.streamingPhase).toBeNull()
      }
    )

    it('存在しないスレッドでは何もしない', () => {
      useChatStore.getState().settleInterruptedTrace('missing')
      expect(useChatStore.getState().threads.has('missing')).toBe(false)
    })
  })
})
