import { http, HttpResponse, delay } from 'msw'

// トピック定義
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
}

// LLM/AI/ML テーマの yes_no 問題プール（12問以上）
const mockQuizQuestions = [
  {
    id: crypto.randomUUID(),
    question_text: 'Transformerアーキテクチャは、RNNと異なり並列計算が可能である。',
    question_type: 'yes_no',
    topics: [topics.transformer],
  },
  {
    id: crypto.randomUUID(),
    question_text: 'GPTシリーズはEncoder-only Transformerを採用している。',
    question_type: 'yes_no',
    topics: [topics.llm],
  },
  {
    id: crypto.randomUUID(),
    question_text:
      'Self-Attentionでは、入力シーケンス内の各トークンが他のすべてのトークンと関連性を計算する。',
    question_type: 'yes_no',
    topics: [topics.transformer],
  },
  {
    id: crypto.randomUUID(),
    question_text: 'BERTは左から右へ一方向にトークンを処理するモデルである。',
    question_type: 'yes_no',
    topics: [topics.llm],
  },
  {
    id: crypto.randomUUID(),
    question_text: 'ファインチューニングでは、事前学習済みモデルの重みを初期値として使用する。',
    question_type: 'yes_no',
    topics: [topics.training],
  },
  {
    id: crypto.randomUUID(),
    question_text:
      'RLHF（人間のフィードバックによる強化学習）は、LLMの出力を人間の好みに合わせるために用いられる。',
    question_type: 'yes_no',
    topics: [topics.training],
  },
  {
    id: crypto.randomUUID(),
    question_text: 'RAG（検索拡張生成）は、外部知識ベースを参照せずに回答を生成する手法である。',
    question_type: 'yes_no',
    topics: [topics.prompting],
  },
  {
    id: crypto.randomUUID(),
    question_text:
      'BPE（バイトペアエンコーディング）はサブワード単位でテキストをトークン化する手法である。',
    question_type: 'yes_no',
    topics: [topics.transformer],
  },
  {
    id: crypto.randomUUID(),
    question_text:
      'Chain-of-Thought（CoT）プロンプティングは、LLMが段階的に推論するよう促す技法である。',
    question_type: 'yes_no',
    topics: [topics.prompting],
  },
  {
    id: crypto.randomUUID(),
    question_text:
      'Positional Encodingは、Transformerモデルにトークンのシーケンシャルなポジション情報を与えるために使われる。',
    question_type: 'yes_no',
    topics: [topics.transformer],
  },
  {
    id: crypto.randomUUID(),
    question_text:
      'LoRA（Low-Rank Adaptation）は、モデル全体ではなく少数のパラメータを追加・更新することでファインチューニングを効率化する手法である。',
    question_type: 'yes_no',
    topics: [topics.training],
  },
  {
    id: crypto.randomUUID(),
    question_text:
      'ハルシネーション（Hallucination）とは、LLMが事実と異なる情報を自信を持って生成する現象を指す。',
    question_type: 'yes_no',
    topics: [topics.llm],
  },
  {
    id: crypto.randomUUID(),
    question_text:
      'Few-shotプロンプティングでは、モデルに少数の例示を与えることでタスクを説明する。',
    question_type: 'yes_no',
    topics: [topics.prompting],
  },
]

// モック用の正解マップ（奇数インデックスが 'no'、偶数が 'yes'）
const mockCorrectAnswers: Record<string, 'yes' | 'no'> = {}

interface QuizAnswerInput {
  question_id: string
  answer?: 'yes' | 'no' | null
  elapsed_ms?: number
}

interface SubmitQuizRequest {
  answers: QuizAnswerInput[]
}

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

    // 200: 10問をランダムに選択して返す
    const shuffled = [...mockQuizQuestions].sort(() => Math.random() - 0.5)
    const selected = shuffled.slice(0, 10)

    // 正解を生成して保持
    // 前回のテスト由来の stale データをクリア
    for (const key of Object.keys(mockCorrectAnswers)) {
      delete mockCorrectAnswers[key]
    }
    selected.forEach((q, i) => {
      mockCorrectAnswers[q.id] = i % 2 === 0 ? 'yes' : 'no'
    })

    return HttpResponse.json(selected, {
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

      // 採点
      let score = 0

      const topicPool = [topics.transformer, topics.llm, topics.training, topics.prompting]
      const answers = body.answers.map((r, index) => {
        const correctAnswer = mockCorrectAnswers[r.question_id] ?? 'yes'
        const isSkipped = r.answer == null
        const isCorrect = !isSkipped && r.answer === correctAnswer
        if (isCorrect) score++

        return {
          question_id: r.question_id,
          question_text: mockQuizQuestions[index % mockQuizQuestions.length].question_text,
          question_type: 'yes_no' as const,
          is_skipped: isSkipped,
          is_correct: isCorrect,
          answer: r.answer ?? null,
          correct_answer: correctAnswer,
          explanation:
            index % 4 === 0
              ? null
              : `解説サンプル: 第${index + 1}問の正解理由と背景の補足説明です。`,
          elapsed_ms: r.elapsed_ms ?? 3000 + index * 100,
          topics: [topicPool[index % topicPool.length]],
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

    const topicPool = [topics.transformer, topics.llm, topics.training, topics.prompting]
    // 正解マップ: 偶数 yes、奇数 no
    // ユーザー回答: index % 3 !== 2 の場合は正解と同じ、index % 3 === 2 の場合は逆
    const mockAnswers = Array.from({ length: 10 }, (_, index) => {
      const correctAnswer = index % 2 === 0 ? ('yes' as const) : ('no' as const)
      const isCorrect = index % 3 !== 2
      const userAnswer = isCorrect ? correctAnswer : correctAnswer === 'yes' ? 'no' : 'yes'
      return {
        question_id: crypto.randomUUID(),
        question_text: mockQuizQuestions[index % mockQuizQuestions.length].question_text,
        question_type: 'yes_no' as const,
        is_skipped: false,
        is_correct: isCorrect,
        answer: userAnswer,
        correct_answer: correctAnswer,
        explanation:
          index % 4 === 0 ? null : `解説サンプル: 第${index + 1}問の正解理由と背景の補足説明です。`,
        elapsed_ms: 3000 + index * 100,
        topics: [topicPool[index % topicPool.length]],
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
