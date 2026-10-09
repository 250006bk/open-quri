import { http, HttpResponse, delay } from 'msw'

import { resolveLocalized, type Localized } from './users'

// 問題本文は `texts` に ja/en を両持ちし、`resolveLocalized` (users.ts) で currentLocale に
// 応じて解決する。実 backend は read 経路で `question_text` を `display_locale` 解決し
// （`ja → en` の 2 段フォールバック）単一フィールドで返すのと同じ意味論。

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
  question_type: 'yes_no'
  topics: Array<{ slug: string; names: Array<{ locale: string; name: string }> }>
}> = [
  {
    id: crypto.randomUUID(),
    texts: {
      ja: 'Transformerアーキテクチャは、RNNと異なり並列計算が可能である。',
      en: 'Unlike RNNs, the Transformer architecture allows parallel computation.',
    },
    question_type: 'yes_no',
    topics: [topics.transformer],
  },
  {
    id: crypto.randomUUID(),
    texts: {
      ja: 'GPTシリーズはEncoder-only Transformerを採用している。',
      en: 'The GPT series adopts an encoder-only Transformer.',
    },
    question_type: 'yes_no',
    topics: [topics.llm],
  },
  {
    id: crypto.randomUUID(),
    texts: {
      ja: 'Self-Attentionでは、入力シーケンス内の各トークンが他のすべてのトークンと関連性を計算する。',
      en: 'In self-attention, each token in the input sequence computes relevance with every other token.',
    },
    question_type: 'yes_no',
    topics: [topics.transformer],
  },
  {
    id: crypto.randomUUID(),
    texts: {
      ja: 'BERTは左から右へ一方向にトークンを処理するモデルである。',
      en: 'BERT processes tokens unidirectionally from left to right.',
    },
    question_type: 'yes_no',
    topics: [topics.llm],
  },
  {
    id: crypto.randomUUID(),
    // ja のみ: en 表示時は ja 本文にフォールバックする。
    texts: {
      ja: 'ファインチューニングでは、事前学習済みモデルの重みを初期値として使用する。',
    },
    question_type: 'yes_no',
    topics: [topics.training],
  },
  {
    id: crypto.randomUUID(),
    texts: {
      ja: 'RLHF（人間のフィードバックによる強化学習）は、LLMの出力を人間の好みに合わせるために用いられる。',
      en: 'RLHF (reinforcement learning from human feedback) is used to align LLM outputs with human preferences.',
    },
    question_type: 'yes_no',
    topics: [topics.training],
  },
  {
    id: crypto.randomUUID(),
    texts: {
      ja: 'RAG（検索拡張生成）は、外部知識ベースを参照せずに回答を生成する手法である。',
      en: 'RAG (retrieval-augmented generation) generates answers without referencing an external knowledge base.',
    },
    question_type: 'yes_no',
    topics: [topics.prompting],
  },
  {
    id: crypto.randomUUID(),
    texts: {
      ja: 'BPE（バイトペアエンコーディング）はサブワード単位でテキストをトークン化する手法である。',
      en: 'BPE (byte pair encoding) tokenizes text at the subword level.',
    },
    question_type: 'yes_no',
    topics: [topics.transformer],
  },
  {
    id: crypto.randomUUID(),
    texts: {
      ja: 'Chain-of-Thought（CoT）プロンプティングは、LLMが段階的に推論するよう促す技法である。',
      en: 'Chain-of-Thought (CoT) prompting encourages an LLM to reason step by step.',
    },
    question_type: 'yes_no',
    topics: [topics.prompting],
  },
  {
    id: crypto.randomUUID(),
    // en のみ: ja 表示時は en 本文にフォールバックする。
    texts: {
      en: 'Positional encoding gives the Transformer model information about the sequential position of tokens.',
    },
    question_type: 'yes_no',
    topics: [topics.transformer],
  },
  {
    id: crypto.randomUUID(),
    texts: {
      ja: 'LoRA（Low-Rank Adaptation）は、モデル全体ではなく少数のパラメータを追加・更新することでファインチューニングを効率化する手法である。',
      en: 'LoRA (Low-Rank Adaptation) makes fine-tuning efficient by adding and updating a small number of parameters instead of the whole model.',
    },
    question_type: 'yes_no',
    topics: [topics.training],
  },
  {
    id: crypto.randomUUID(),
    texts: {
      ja: 'ハルシネーション（Hallucination）とは、LLMが事実と異なる情報を自信を持って生成する現象を指す。',
      en: 'Hallucination refers to an LLM confidently generating information that is factually incorrect.',
    },
    question_type: 'yes_no',
    topics: [topics.llm],
  },
  {
    id: crypto.randomUUID(),
    texts: {
      ja: 'Few-shotプロンプティングでは、モデルに少数の例示を与えることでタスクを説明する。',
      en: 'Few-shot prompting explains a task by giving the model a small number of examples.',
    },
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

// 結果系で使う topic プール。片側欠落 topic（evaluation / safety）も含め、
// 受験結果でも FE `resolveTopicName` のフォールバックを体感できるようにする。
const topicPool = [
  topics.transformer,
  topics.llm,
  topics.training,
  topics.prompting,
  topics.evaluation,
  topics.safety,
]

/**
 * 問題の出典のデモ。生成時に固定された言語版・ページを開く出典（英語版）と、
 * 元の言語版が削除されて記録なしになった出典を混ぜる。出典のない問題もある。
 */
function mockSourceFor(index: number) {
  if (index % 3 === 1) {
    return {
      material_id: 'llm-2026s-lecture-01-mat-1',
      document_id: 'llm-2026s-lecture-01-mat-1-en',
      revision_id: '770e8400-e29b-41d4-a716-446655440002',
      page_number: 3,
      title: 'Lecture slides',
      excerpt: 'Neural networks are trained with backpropagation',
    }
  }
  if (index % 3 === 2) {
    return {
      material_id: null,
      document_id: null,
      revision_id: null,
      title: '講義スライド（削除された版）',
      excerpt: '削除済みの言語版からの抜粋',
    }
  }
  return null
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

    // question_text は currentLocale 解決済みの単一フィールドで返す（shape 不変）。
    const payload = selected.map((q) => ({
      id: q.id,
      question_text: resolveLocalized(q.texts),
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

      // 採点
      let score = 0

      const answers = body.answers.map((r, index) => {
        const correctAnswer = mockCorrectAnswers[r.question_id] ?? 'yes'
        const isSkipped = r.answer == null
        const isCorrect = !isSkipped && r.answer === correctAnswer
        if (isCorrect) score++

        return {
          question_id: r.question_id,
          question_text: resolveLocalized(
            mockQuizQuestions[index % mockQuizQuestions.length].texts
          ),
          question_type: 'yes_no' as const,
          is_skipped: isSkipped,
          is_correct: isCorrect,
          answer: r.answer ?? null,
          correct_answer: correctAnswer,
          explanation:
            index % 4 === 0
              ? null
              : `解説サンプル: 第${index + 1}問の正解理由と背景の補足説明です。`,
          source: mockSourceFor(index),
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

    // 正解マップ: 偶数 yes、奇数 no
    // ユーザー回答: index % 3 !== 2 の場合は正解と同じ、index % 3 === 2 の場合は逆
    const mockAnswers = Array.from({ length: 10 }, (_, index) => {
      const correctAnswer = index % 2 === 0 ? ('yes' as const) : ('no' as const)
      const isCorrect = index % 3 !== 2
      const userAnswer = isCorrect ? correctAnswer : correctAnswer === 'yes' ? 'no' : 'yes'
      return {
        question_id: crypto.randomUUID(),
        question_text: resolveLocalized(mockQuizQuestions[index % mockQuizQuestions.length].texts),
        question_type: 'yes_no' as const,
        is_skipped: false,
        is_correct: isCorrect,
        answer: userAnswer,
        correct_answer: correctAnswer,
        explanation:
          index % 4 === 0 ? null : `解説サンプル: 第${index + 1}問の正解理由と背景の補足説明です。`,
        source: mockSourceFor(index),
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
