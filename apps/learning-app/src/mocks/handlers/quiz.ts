import { http, HttpResponse, delay } from 'msw'

import { resolveLocalizedSelection, type Localized } from './users'

// 問題本文と解説は同じ選択済み翻訳行から返し、その本文の locale を付与する。

// トピック定義。
// transformer / llm / training / prompting は ja・en 両方を持つ。
// evaluation は ja のみ、safety は en のみ。FE `resolveTopicName` の
// 他 locale フォールバック（viewer→他 locale）を dev / Storybook で確認するため。
const topics = {
  transformer: {
    slug: 'transformer-architecture',
    names: [
      { locale: 'ja', name: 'Transformerアーキテクチャ' },
      { locale: 'en', name: 'Transformer Architecture' },
    ],
  },
  llm: {
    slug: 'large-language-models',
    names: [
      { locale: 'ja', name: '大規模言語モデル' },
      { locale: 'en', name: 'Large Language Models' },
    ],
  },
  training: {
    slug: 'training-techniques',
    names: [
      { locale: 'ja', name: '学習手法' },
      { locale: 'en', name: 'Training Techniques' },
    ],
  },
  prompting: {
    slug: 'prompting-techniques',
    names: [
      { locale: 'ja', name: 'プロンプティング技法' },
      { locale: 'en', name: 'Prompting Techniques' },
    ],
  },
  // ja 名のみ: en 表示時は ja 名にフォールバックする。
  evaluation: {
    slug: 'model-evaluation',
    names: [{ locale: 'ja', name: 'モデル評価' }],
  },
  // en 名のみ: ja 表示時は en 名にフォールバックする。
  safety: {
    slug: 'ai-safety',
    names: [{ locale: 'en', name: 'AI Safety' }],
  },
}

// LLM/AI/ML テーマの yes_no 問題プール（12問以上）。
// 大半は ja・en 両方を持つが、一部は ja のみ / en のみにして 2 段フォールバックを再現する。
const mockQuizQuestions: Array<{
  id: string
  texts: Localized
  explanations?: Localized
  correct_answer: 'yes' | 'no'
  question_type: 'yes_no'
  topics: Array<{ slug: string; names: Array<{ locale: string; name: string }> }>
}> = [
  {
    id: crypto.randomUUID(),
    texts: {
      ja: 'Transformerアーキテクチャは、RNNと異なり並列計算が可能である。',
      en: 'Unlike RNNs, the Transformer architecture allows parallel computation.',
      ar: 'https://example.com على عكس RNN، يسمح معمار Transformer بالحوسبة المتوازية.',
    },
    explanations: {
      ja: 'Transformerは各トークンを並列に処理できます。',
      en: 'Transformers can process tokens in parallel.',
    },
    correct_answer: 'yes',
    question_type: 'yes_no',
    topics: [topics.transformer],
  },
  {
    id: crypto.randomUUID(),
    texts: {
      ja: 'GPTシリーズはEncoder-only Transformerを採用している。',
      en: 'The GPT series adopts an encoder-only Transformer.',
    },
    explanations: {
      ja: 'GPTはdecoder-only構成を採用しています。',
      en: 'GPT uses a decoder-only architecture.',
    },
    correct_answer: 'no',
    question_type: 'yes_no',
    topics: [topics.llm],
  },
  {
    id: crypto.randomUUID(),
    texts: {
      ja: 'Self-Attentionでは、入力シーケンス内の各トークンが他のすべてのトークンと関連性を計算する。',
      en: 'In self-attention, each token in the input sequence computes relevance with every other token.',
    },
    correct_answer: 'yes',
    question_type: 'yes_no',
    topics: [topics.transformer],
  },
  {
    id: crypto.randomUUID(),
    texts: {
      ja: 'BERTは左から右へ一方向にトークンを処理するモデルである。',
      en: 'BERT processes tokens unidirectionally from left to right.',
    },
    correct_answer: 'no',
    question_type: 'yes_no',
    topics: [topics.llm],
  },
  {
    id: crypto.randomUUID(),
    // ja のみ: en 表示時は ja 本文にフォールバックする。
    texts: {
      ja: 'ファインチューニングでは、事前学習済みモデルの重みを初期値として使用する。',
    },
    correct_answer: 'yes',
    question_type: 'yes_no',
    topics: [topics.training],
  },
  {
    id: crypto.randomUUID(),
    texts: {
      ja: 'RLHF（人間のフィードバックによる強化学習）は、LLMの出力を人間の好みに合わせるために用いられる。',
      en: 'RLHF (reinforcement learning from human feedback) is used to align LLM outputs with human preferences.',
    },
    correct_answer: 'yes',
    question_type: 'yes_no',
    topics: [topics.training],
  },
  {
    id: crypto.randomUUID(),
    texts: {
      ja: 'RAG（検索拡張生成）は、外部知識ベースを参照せずに回答を生成する手法である。',
      en: 'RAG (retrieval-augmented generation) generates answers without referencing an external knowledge base.',
    },
    correct_answer: 'no',
    question_type: 'yes_no',
    topics: [topics.prompting],
  },
  {
    id: crypto.randomUUID(),
    texts: {
      ja: 'BPE（バイトペアエンコーディング）はサブワード単位でテキストをトークン化する手法である。',
      en: 'BPE (byte pair encoding) tokenizes text at the subword level.',
    },
    correct_answer: 'yes',
    question_type: 'yes_no',
    topics: [topics.transformer],
  },
  {
    id: crypto.randomUUID(),
    texts: {
      ja: 'Chain-of-Thought（CoT）プロンプティングは、LLMが段階的に推論するよう促す技法である。',
      en: 'Chain-of-Thought (CoT) prompting encourages an LLM to reason step by step.',
    },
    correct_answer: 'yes',
    question_type: 'yes_no',
    topics: [topics.prompting],
  },
  {
    id: crypto.randomUUID(),
    // en のみ: ja 表示時は en 本文にフォールバックする。
    texts: {
      en: 'Positional encoding gives the Transformer model information about the sequential position of tokens.',
    },
    correct_answer: 'yes',
    question_type: 'yes_no',
    topics: [topics.transformer],
  },
  {
    id: crypto.randomUUID(),
    texts: {
      ja: 'LoRA（Low-Rank Adaptation）は、モデル全体ではなく少数のパラメータを追加・更新することでファインチューニングを効率化する手法である。',
      en: 'LoRA (Low-Rank Adaptation) makes fine-tuning efficient by adding and updating a small number of parameters instead of the whole model.',
    },
    correct_answer: 'yes',
    question_type: 'yes_no',
    topics: [topics.training],
  },
  {
    id: crypto.randomUUID(),
    texts: {
      ja: 'ハルシネーション（Hallucination）とは、LLMが事実と異なる情報を自信を持って生成する現象を指す。',
      en: 'Hallucination refers to an LLM confidently generating information that is factually incorrect.',
    },
    correct_answer: 'yes',
    question_type: 'yes_no',
    topics: [topics.llm],
  },
  {
    id: crypto.randomUUID(),
    texts: {
      ja: 'Few-shotプロンプティングでは、モデルに少数の例示を与えることでタスクを説明する。',
      en: 'Few-shot prompting explains a task by giving the model a small number of examples.',
    },
    correct_answer: 'yes',
    question_type: 'yes_no',
    topics: [topics.prompting],
  },
]

interface QuizAnswerInput {
  question_id: string
  answer?: 'yes' | 'no' | null
  elapsed_ms?: number
}

interface SubmitQuizRequest {
  answers: QuizAnswerInput[]
}

function selectedQuizRow(question: (typeof mockQuizQuestions)[number], includeExplanation = false) {
  const selection = resolveLocalizedSelection(question.texts)
  return {
    question_text: selection.text,
    ...(selection.locale ? { locale: selection.locale } : {}),
    ...(includeExplanation
      ? {
          explanation: selection.locale
            ? (question.explanations?.[selection.locale] ?? null)
            : null,
        }
      : {}),
  }
}

const questionById = new Map(mockQuizQuestions.map((question) => [question.id, question]))

export const quizHandlers = [
  http.get('/v1/courses/:courseSlug/lectures/:lectureSlug/quiz/questions', async ({ params }) => {
    const { lectureSlug } = params as { courseSlug: string; lectureSlug: string }
    await delay(200)

    // 404: 存在しない講義
    if (lectureSlug === 'not-found-lecture') {
      return HttpResponse.json({ detail: 'Lecture not found' }, { status: 404 })
    }

    // 422: 問題数不足
    if (lectureSlug === 'insufficient-questions') {
      return HttpResponse.json(
        { detail: 'At least 10 published questions are required, but only 5 found' },
        { status: 422 }
      )
    }

    // 先頭2問は locale フォールバック確認用に固定し、残りはランダムにする。
    const shuffled = [...mockQuizQuestions.slice(2)].sort(() => Math.random() - 0.5)
    const selected = [...mockQuizQuestions.slice(0, 2), ...shuffled.slice(0, 8)]

    // question_text は currentLocale 解決済みの単一フィールドで返す（shape 不変）。
    const payload = selected.map((q) => ({
      id: q.id,
      ...selectedQuizRow(q),
      question_type: q.question_type,
      topics: q.topics,
    }))

    return HttpResponse.json(payload, {
      headers: { 'Cache-Control': 'no-store' },
    })
  }),

  http.post(
    '/v1/courses/:courseSlug/lectures/:lectureSlug/quiz/sessions',
    async ({ params, request }) => {
      const { lectureSlug } = params as { courseSlug: string; lectureSlug: string }
      await delay(300)

      // 404: 存在しない講義
      if (lectureSlug === 'not-found-lecture') {
        return HttpResponse.json({ detail: 'Lecture not found' }, { status: 404 })
      }

      const body = (await request.json()) as SubmitQuizRequest

      // 422: バリデーションエラー（回答数不一致）
      if (body.answers.length !== 10) {
        return HttpResponse.json(
          { detail: 'Expected 10 answers, got ' + body.answers.length },
          { status: 422 }
        )
      }

      const unknownAnswer = body.answers.find((answer) => !questionById.has(answer.question_id))
      if (unknownAnswer) {
        return HttpResponse.json(
          {
            detail: `Question ${unknownAnswer.question_id} is not a published question in this lecture`,
          },
          { status: 422 }
        )
      }

      // 採点
      let score = 0

      const answers = body.answers.map((r, index) => {
        const question = questionById.get(r.question_id)!
        const correctAnswer = question.correct_answer
        const isSkipped = r.answer == null
        const isCorrect = !isSkipped && r.answer === correctAnswer
        if (isCorrect) score++

        return {
          question_id: r.question_id,
          ...selectedQuizRow(question, true),
          question_type: 'yes_no' as const,
          is_skipped: isSkipped,
          is_correct: isCorrect,
          answer: r.answer ?? null,
          correct_answer: correctAnswer,
          elapsed_ms: r.elapsed_ms ?? 3000 + index * 100,
          topics: question.topics,
        }
      })

      const totalElapsedMs = answers.reduce((sum, a) => sum + a.elapsed_ms, 0)

      // topic_scores 集計
      const topicMap = new Map<
        string,
        { correct: number; total: number; names: { locale: string; name: string }[] }
      >()
      for (const r of answers) {
        for (const t of r.topics) {
          const existing = topicMap.get(t.slug) ?? {
            correct: 0,
            total: 0,
            names: t.names,
          }
          existing.total++
          if (r.is_correct) existing.correct++
          topicMap.set(t.slug, existing)
        }
      }
      const topicScores = Array.from(topicMap.entries()).map(
        ([slug, { correct, total, names }]) => ({
          topic_slug: slug,
          names,
          correct_count: correct,
          total_count: total,
        })
      )

      return HttpResponse.json(
        {
          session_id: crypto.randomUUID(),
          score,
          total_questions: 10,
          total_elapsed_ms: totalElapsedMs,
          answers,
          topic_scores: topicScores,
        },
        { status: 201 }
      )
    }
  ),

  // セッション結果取得
  http.get('/v1/quiz/my-sessions/:sessionId', async ({ params }) => {
    const { sessionId } = params as {
      sessionId: string
    }
    await delay(200)

    if (sessionId === 'not-found-session') {
      return HttpResponse.json({ detail: 'Session not found' }, { status: 404 })
    }

    if (sessionId === 'other-user-session') {
      return HttpResponse.json({ detail: 'Forbidden' }, { status: 403 })
    }

    // 履歴の正解は各問題の定義から取り、回答の正誤だけを順序で変える。
    const mockAnswers = mockQuizQuestions.slice(0, 10).map((question, index) => {
      const correctAnswer = question.correct_answer
      const isCorrect = index % 3 !== 2
      const userAnswer = isCorrect ? correctAnswer : correctAnswer === 'yes' ? 'no' : 'yes'
      return {
        question_id: question.id,
        ...selectedQuizRow(question, true),
        question_type: 'yes_no' as const,
        is_skipped: false,
        is_correct: isCorrect,
        answer: userAnswer,
        correct_answer: correctAnswer,
        elapsed_ms: 3000 + index * 100,
        topics: question.topics,
      }
    })

    const score = mockAnswers.filter((a) => a.is_correct).length

    const topicMap = new Map<
      string,
      { correct: number; total: number; names: { locale: string; name: string }[] }
    >()
    for (const r of mockAnswers) {
      for (const t of r.topics) {
        const existing = topicMap.get(t.slug) ?? { correct: 0, total: 0, names: t.names }
        existing.total++
        if (r.is_correct) existing.correct++
        topicMap.set(t.slug, existing)
      }
    }
    const topicScores = Array.from(topicMap.entries()).map(([slug, { correct, total, names }]) => ({
      topic_slug: slug,
      names,
      correct_count: correct,
      total_count: total,
    }))

    return HttpResponse.json({
      session_id: sessionId,
      score,
      total_questions: 10,
      total_elapsed_ms: 35000,
      answers: mockAnswers,
      topic_scores: topicScores,
    })
  }),

  // 受験履歴一覧
  http.get('/v1/courses/:courseSlug/lectures/:lectureSlug/quiz/my-sessions', async ({ params }) => {
    const { lectureSlug } = params as { courseSlug: string; lectureSlug: string }
    await delay(200)

    if (lectureSlug === 'not-found-lecture') {
      return HttpResponse.json({ detail: 'Lecture not found' }, { status: 404 })
    }

    return HttpResponse.json([
      {
        session_id: 'uuid-session-1',
        score: 6,
        total_questions: 10,
        created_at: '2026-03-30T10:00:00Z',
      },
      {
        session_id: 'uuid-session-2',
        score: 8,
        total_questions: 10,
        created_at: '2026-03-29T10:00:00Z',
      },
    ])
  }),

  // クイズサマリー
  http.get('/v1/courses/:courseSlug/lectures/:lectureSlug/quiz/summary', async ({ params }) => {
    const { lectureSlug } = params as { courseSlug: string; lectureSlug: string }
    await delay(200)

    if (lectureSlug === 'not-found-lecture') {
      return HttpResponse.json({ detail: 'Lecture not found' }, { status: 404 })
    }

    if (lectureSlug === 'no-quiz-lecture' || lectureSlug !== 'lecture-01') {
      return HttpResponse.json({
        best_score: null,
        best_total_questions: null,
        latest_score: null,
        latest_total_questions: null,
        attempt_count: 0,
        topic_scores: [],
      })
    }

    return HttpResponse.json({
      best_score: 8,
      best_total_questions: 10,
      latest_score: 6,
      latest_total_questions: 10,
      attempt_count: 2,
      topic_scores: [
        {
          topic_slug: 'transformer-architecture',
          names: topics.transformer.names,
          correct_count: 3,
          total_count: 4,
        },
        {
          topic_slug: 'large-language-models',
          names: topics.llm.names,
          correct_count: 2,
          total_count: 3,
        },
        {
          topic_slug: 'training-techniques',
          names: topics.training.names,
          correct_count: 2,
          total_count: 2,
        },
        {
          topic_slug: 'prompting-techniques',
          names: topics.prompting.names,
          correct_count: 1,
          total_count: 1,
        },
      ],
    })
  }),
]
