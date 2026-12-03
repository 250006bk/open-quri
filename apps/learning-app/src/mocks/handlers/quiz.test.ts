import { describe, it, expect, beforeAll, afterEach, afterAll } from 'vitest'
import { setupServer } from 'msw/node'
import { quizHandlers } from './quiz'
import { setCurrentLocale, resetUserSettingsState } from './users'

const server = setupServer(...quizHandlers)

describe('Quiz API Handler', () => {
  beforeAll(() => server.listen())
  afterEach(() => {
    server.resetHandlers()
    resetUserSettingsState()
  })
  afterAll(() => server.close())

  it('有効な講義に対して10問を返す', async () => {
    const response = await fetch('/v1/courses/llm-2026s/lectures/lecture-01/quiz/questions')
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(Array.isArray(data)).toBe(true)
    expect(data).toHaveLength(10)

    const question = data[0]
    expect(question).toHaveProperty('id')
    expect(question).toHaveProperty('question_text')
    expect(question).toHaveProperty('question_type', 'yes_no')
    expect(question).not.toHaveProperty('answer')
  })

  it('各問題にtopicsフィールドが含まれる', async () => {
    const response = await fetch('/v1/courses/llm-2026s/lectures/lecture-01/quiz/questions')
    const data = await response.json()

    const question = data[0]
    expect(question).toHaveProperty('topics')
    expect(Array.isArray(question.topics)).toBe(true)
    expect(question.topics.length).toBeGreaterThan(0)

    const topic = question.topics[0]
    expect(topic).toHaveProperty('slug')
    expect(topic).toHaveProperty('names')
    expect(topic.names.length).toBeGreaterThan(0)
    expect(topic.names[0]).toHaveProperty('locale')
    expect(topic.names[0]).toHaveProperty('name')
  })

  it('存在しない講義に404を返す', async () => {
    const response = await fetch('/v1/courses/llm-2026s/lectures/not-found-lecture/quiz/questions')
    const data = await response.json()

    expect(response.status).toBe(404)
    expect(data).toHaveProperty('detail', 'Lecture not found')
  })

  it('問題数不足の講義に422を返す', async () => {
    const response = await fetch(
      '/v1/courses/llm-2026s/lectures/insufficient-questions/quiz/questions'
    )
    const data = await response.json()

    expect(response.status).toBe(422)
    expect(data).toHaveProperty(
      'detail',
      'At least 10 published questions are required, but only 5 found'
    )
  })

  it('講義に含まれない question ID の送信に422を返す', async () => {
    const response = await fetch('/v1/courses/llm-2026s/lectures/lecture-01/quiz/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        answers: Array.from({ length: 10 }, (_, index) => ({
          question_id: index === 0 ? 'unknown-question-id' : `known-question-${index}`,
          answer: 'yes',
        })),
      }),
    })
    const result = await response.json()

    expect(response.status).toBe(422)
    expect(result.detail).toBe(
      'Question unknown-question-id is not a published question in this lecture'
    )
  })

  it('Cache-Control: no-store ヘッダーを返す', async () => {
    const response = await fetch('/v1/courses/llm-2026s/lectures/lecture-01/quiz/questions')

    expect(response.headers.get('Cache-Control')).toBe('no-store')
  })

  it('受験履歴も選択された問題行の本文・解説・localeを返す', async () => {
    setCurrentLocale('ar')
    const response = await fetch('/v1/quiz/my-sessions/session-history')
    const result = await response.json()

    expect(result.answers[0]).toMatchObject({
      question_text: 'https://example.com على عكس RNN، يسمح معمار Transformer بالحوسبة المتوازية.',
      locale: 'ar',
      explanation: null,
    })
    expect(result.answers[1]).toMatchObject({
      question_text: 'The GPT series adopts an encoder-only Transformer.',
      locale: 'en',
      explanation: 'GPT uses a decoder-only architecture.',
    })
  })

  it('翻訳 locale と結果本文・解説を question ID ごとに同じ行から返す', async () => {
    setCurrentLocale('ar')
    const questions = await (
      await fetch('/v1/courses/llm-2026s/lectures/lecture-01/quiz/questions')
    ).json()
    const [arabicQuestion, englishFallbackQuestion] = questions

    expect(arabicQuestion.question_text).toBe(
      'https://example.com على عكس RNN، يسمح معمار Transformer بالحوسبة المتوازية.'
    )
    expect(arabicQuestion.locale).toBe('ar')
    expect(arabicQuestion).not.toHaveProperty('explanation')
    expect(englishFallbackQuestion.question_text).toContain('encoder-only Transformer')
    expect(englishFallbackQuestion.locale).toBe('en')

    const response = await fetch('/v1/courses/llm-2026s/lectures/lecture-01/quiz/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        answers: questions.map((question: { id: string }) => ({ question_id: question.id })),
      }),
    })
    const result = await response.json()
    const answers = new Map(
      result.answers.map((answer: { question_id: string }) => [answer.question_id, answer])
    )

    expect(answers.get(arabicQuestion.id)).toMatchObject({
      question_text: arabicQuestion.question_text,
      locale: 'ar',
      explanation: null,
    })
    expect(answers.get(englishFallbackQuestion.id)).toMatchObject({
      question_text: englishFallbackQuestion.question_text,
      locale: 'en',
      explanation: expect.any(String),
    })
  })

  describe('POST /quiz/sessions', () => {
    it('10問の回答を送信すると201で採点結果を返す', async () => {
      const questionsRes = await fetch('/v1/courses/llm-2026s/lectures/lecture-01/quiz/questions')
      const questions = await questionsRes.json()

      const responses = questions.map((q: { id: string }, i: number) => ({
        question_id: q.id,
        answer: i % 2 === 0 ? 'yes' : 'no',
        elapsed_ms: 3000 + i * 100,
      }))

      const submitRes = await fetch('/v1/courses/llm-2026s/lectures/lecture-01/quiz/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: responses }),
      })
      const data = await submitRes.json()

      expect(submitRes.status).toBe(201)
      expect(data).toHaveProperty('session_id')
      expect(data).toHaveProperty('score')
      expect(data).toHaveProperty('total_questions', 10)
      expect(data).toHaveProperty('total_elapsed_ms')
      expect(data.answers).toHaveLength(10)
      expect(Array.isArray(data.topic_scores)).toBe(true)
      expect(data.topic_scores.length).toBeGreaterThan(0)
      const firstTopic = data.topic_scores[0]
      expect(firstTopic).toHaveProperty('topic_slug')
      expect(firstTopic).toHaveProperty('names')
      expect(firstTopic.names[0]).toHaveProperty('locale')
      expect(firstTopic.names[0]).toHaveProperty('name')

      const firstResponse = data.answers[0]
      expect(firstResponse).toHaveProperty('question_id')
      expect(firstResponse).toHaveProperty('question_text')
      expect(firstResponse).toHaveProperty('is_correct')
      expect(firstResponse).toHaveProperty('correct_answer')
      expect(firstResponse).toHaveProperty('elapsed_ms')
      expect(firstResponse).toHaveProperty('topics')
      expect(firstResponse.topics[0]).toHaveProperty('slug')
      expect(firstResponse.topics[0].names[0]).toHaveProperty('locale')
      expect(firstResponse.topics[0].names[0]).toHaveProperty('name')
    })

    it('存在しない講義に404を返す', async () => {
      const responses = Array.from({ length: 10 }, (_, i) => ({
        question_id: crypto.randomUUID(),
        answer: 'yes',
        elapsed_ms: 3000 + i * 100,
      }))

      const res = await fetch('/v1/courses/llm-2026s/lectures/not-found-lecture/quiz/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: responses }),
      })

      expect(res.status).toBe(404)
    })

    it('回答数不一致で422を返す', async () => {
      const responses = Array.from({ length: 5 }, (_, i) => ({
        question_id: crypto.randomUUID(),
        answer: 'yes',
        elapsed_ms: 3000 + i * 100,
      }))

      const res = await fetch('/v1/courses/llm-2026s/lectures/lecture-01/quiz/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: responses }),
      })

      expect(res.status).toBe(422)
    })

    it('スキップした問題は is_skipped=true, is_correct=false になる', async () => {
      const questionsRes = await fetch('/v1/courses/llm-2026s/lectures/lecture-01/quiz/questions')
      const questions = await questionsRes.json()

      const responses = questions.map((q: { id: string }, i: number) => ({
        question_id: q.id,
        ...(i === 0 ? {} : { answer: 'yes' }),
        elapsed_ms: 3000,
      }))

      const submitRes = await fetch('/v1/courses/llm-2026s/lectures/lecture-01/quiz/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: responses }),
      })
      const data = await submitRes.json()

      expect(submitRes.status).toBe(201)
      expect(data.answers[0].is_skipped).toBe(true)
      expect(data.answers[0].is_correct).toBe(false)
    })

    it('total_elapsed_ms が各問題の elapsed_ms の合計と一致する', async () => {
      const questionsRes = await fetch('/v1/courses/llm-2026s/lectures/lecture-01/quiz/questions')
      const questions = await questionsRes.json()

      const responses = questions.map((q: { id: string }) => ({
        question_id: q.id,
        answer: 'yes',
      }))

      const submitRes = await fetch('/v1/courses/llm-2026s/lectures/lecture-01/quiz/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: responses }),
      })
      const data = await submitRes.json()

      const sumFromAnswers = data.answers.reduce(
        (sum: number, a: { elapsed_ms: number }) => sum + a.elapsed_ms,
        0
      )
      expect(data.total_elapsed_ms).toBe(sumFromAnswers)
    })
  })

  describe('locale 連動 (currentLocale)', () => {
    type SessionResponse = {
      answers: Array<{ question_text: string }>
      topic_scores: Array<{ topic_slug: string; names: Array<{ locale: string; name: string }> }>
    }

    async function fetchSession(): Promise<SessionResponse> {
      const res = await fetch('/v1/quiz/my-sessions/session-locale')
      return (await res.json()) as SessionResponse
    }

    it('ja/en で両言語を持つ問題の question_text が切り替わる', async () => {
      resetUserSettingsState()
      const ja = await fetchSession()
      setCurrentLocale('en')
      const en = await fetchSession()

      // index 0 の問題は ja・en 両方を持つため切り替わる
      expect(en.answers[0].question_text).not.toBe(ja.answers[0].question_text)
      expect(ja.answers[0].question_text).toContain('Transformer')
      expect(en.answers[0].question_text).toContain('Unlike RNNs')
    })

    it('en 訳の無い問題は ja 本文にフォールバックする', async () => {
      resetUserSettingsState()
      const ja = await fetchSession()
      setCurrentLocale('en')
      const en = await fetchSession()

      // index 4 (ファインチューニング) は ja のみ → en でも同一
      expect(en.answers[4].question_text).toBe(ja.answers[4].question_text)
      expect(en.answers[4].question_text).toContain('ファインチューニング')
    })

    it('ja 訳の無い問題は en 本文にフォールバックする', async () => {
      resetUserSettingsState()
      const ja = await fetchSession()
      setCurrentLocale('en')
      const en = await fetchSession()

      // index 9 (Positional Encoding) は en のみ → ja でも同一
      expect(ja.answers[9].question_text).toBe(en.answers[9].question_text)
      expect(ja.answers[9].question_text).toContain('Positional encoding')
    })

    it('topic の names[] は locale 解決せず配列のまま返る (FE 側で解決)', async () => {
      setCurrentLocale('en')
      const data = await fetchSession()
      const transformer = data.topic_scores.find((t) => t.topic_slug === 'transformer-architecture')
      expect(transformer?.names).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ locale: 'ja' }),
          expect.objectContaining({ locale: 'en' }),
        ])
      )
    })
  })
})
