import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import QuizResultScreen from './quiz-result-screen'
import { buildQuizResult } from './quiz-result-screen.fixtures'
import type { components } from '@quri/contracts/types'
import { useLocaleStore } from '@/stores/localeStore'

type QuizSessionResponse = components['schemas']['QuizSessionResponse']

const mockResult: QuizSessionResponse = {
  session_id: 'session-1',
  score: 7,
  total_questions: 10,
  total_elapsed_ms: 35000,
  answers: [
    {
      question_id: 'q-1',
      question_text: '問題1のテキスト',
      question_type: 'yes_no',
      is_skipped: false,
      is_correct: true,
      answer: 'yes',
      correct_answer: 'yes',
      explanation: '解説テキスト1',
      elapsed_ms: 3500,
      topics: [
        { slug: 'neural-networks', names: [{ locale: 'ja', name: 'ニューラルネットワーク' }] },
      ],
    },
    {
      question_id: 'q-2',
      question_text: '問題2のテキスト',
      question_type: 'yes_no',
      is_skipped: false,
      is_correct: false,
      answer: 'no',
      correct_answer: 'yes',
      explanation: null,
      elapsed_ms: 4000,
      topics: [{ slug: 'transformers', names: [{ locale: 'ja', name: 'Transformer' }] }],
    },
    {
      question_id: 'q-3',
      question_text: '問題3のテキスト',
      question_type: 'yes_no',
      is_skipped: true,
      is_correct: false,
      correct_answer: 'no',
      explanation: 'スキップ問題の解説',
      elapsed_ms: 2000,
      topics: [
        { slug: 'neural-networks', names: [{ locale: 'ja', name: 'ニューラルネットワーク' }] },
      ],
    },
  ],
  topic_scores: [
    {
      topic_slug: 'neural-networks',
      names: [{ locale: 'ja', name: 'ニューラルネットワーク' }],
      correct_count: 1,
      total_count: 2,
    },
    {
      topic_slug: 'transformers',
      names: [{ locale: 'ja', name: 'Transformer' }],
      correct_count: 0,
      total_count: 1,
    },
  ],
}

const previewDialog = vi.hoisted(() => ({ lastSource: null as unknown }))

// 出典を開く先（教材の取得・描画）は CitationPreviewDialog 側で検証済み。ここでは渡す参照だけを確かめる
vi.mock('../_shared/citation-preview-dialog', () => ({
  CitationPreviewDialog: ({ source }: { source: unknown }) => {
    previewDialog.lastSource = source
    return source ? <div data-testid="citation-preview" /> : null
  },
}))

describe('QuizResultScreen', () => {
  it('スコアがパーセンテージで表示される', () => {
    render(<QuizResultScreen result={mockResult} onRetry={vi.fn()} onBack={vi.fn()} />)

    expect(screen.getByText('70%')).toBeInTheDocument()
    expect(screen.getByText('7問正解 / 10問中')).toBeInTheDocument()
  })

  it('自己確認であることを示す「理解度チェックの結果」見出しを表示する', () => {
    render(<QuizResultScreen result={mockResult} onRetry={vi.fn()} onBack={vi.fn()} />)

    expect(screen.getByText('理解度チェックの結果')).toBeInTheDocument()
  })

  it('合計応答時間が表示される', () => {
    render(<QuizResultScreen result={mockResult} onRetry={vi.fn()} onBack={vi.fn()} />)

    expect(screen.getByText(/合計時間: 0:35/)).toBeInTheDocument()
  })

  it('トピック別の正答率が日本語名で表示される', () => {
    render(<QuizResultScreen result={mockResult} onRetry={vi.fn()} onBack={vi.fn()} />)

    // ResultSummary はトピック名を日本語ローカライズ名で表示する
    expect(screen.getAllByText('ニューラルネットワーク').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Transformer').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText(/1\/2/)).toBeInTheDocument()
    expect(screen.getByText(/0\/1/)).toBeInTheDocument()
  })

  it('各回答カードが表示される', () => {
    render(<QuizResultScreen result={mockResult} onRetry={vi.fn()} onBack={vi.fn()} />)

    expect(screen.getByText('問題1のテキスト')).toBeInTheDocument()
    expect(screen.getByText('問題2のテキスト')).toBeInTheDocument()
    expect(screen.getByText('問題3のテキスト')).toBeInTheDocument()
    // 正解/不正解はaria-labelで表現される
    expect(screen.getByLabelText('はい — あなたの回答、正解')).toBeInTheDocument()
    expect(screen.getByLabelText('いいえ — あなたの回答、不正解')).toBeInTheDocument()
  })

  it('「もう一度チェックする」ボタンで onRetry が呼ばれる', () => {
    const onRetry = vi.fn()
    render(<QuizResultScreen result={mockResult} onRetry={onRetry} onBack={vi.fn()} />)

    fireEvent.click(screen.getAllByRole('button', { name: 'もう一度チェックする' })[0])

    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('「講義に戻る」ボタンで onBack が呼ばれる', () => {
    const onBack = vi.fn()
    render(<QuizResultScreen result={mockResult} onRetry={vi.fn()} onBack={onBack} />)

    fireEvent.click(screen.getAllByRole('button', { name: '講義に戻る' })[0])

    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('解説のある問題の本文が結果画面に表示される', () => {
    render(<QuizResultScreen result={mockResult} onRetry={vi.fn()} onBack={vi.fn()} />)

    expect(screen.getByText('解説テキスト1')).toBeInTheDocument()
  })

  it('スキップ問題でも explanation が string なら本文が表示される', () => {
    render(<QuizResultScreen result={mockResult} onRetry={vi.fn()} onBack={vi.fn()} />)

    expect(screen.getByText('スキップ問題の解説')).toBeInTheDocument()
  })
})

describe('QuizResultScreen トピック名の locale 解決', () => {
  afterEach(() => {
    // 他テストへ漏らさないよう store を既定値へ戻す
    useLocaleStore.setState({ locale: 'ja' })
    vi.restoreAllMocks()
  })

  it('locale=en のとき topic の en 名が表示される', () => {
    useLocaleStore.setState({ locale: 'en' })
    const result = buildQuizResult([
      {
        topic_slug: 'transformer-architecture',
        names: [
          { locale: 'ja', name: 'Transformerアーキテクチャ' },
          { locale: 'en', name: 'Transformer Architecture' },
        ],
        correct_count: 3,
        total_count: 4,
      },
    ])

    render(<QuizResultScreen result={result} onRetry={vi.fn()} onBack={vi.fn()} />)

    expect(screen.getByText('Transformer Architecture')).toBeInTheDocument()
    expect(screen.queryByText('Transformerアーキテクチャ')).toBeNull()
  })

  it('locale=en で en 名が欠落している topic は ja 名にフォールバックする', () => {
    useLocaleStore.setState({ locale: 'en' })
    const result = buildQuizResult([
      {
        topic_slug: 'model-evaluation',
        names: [{ locale: 'ja', name: 'モデル評価' }],
        correct_count: 2,
        total_count: 2,
      },
    ])

    render(<QuizResultScreen result={result} onRetry={vi.fn()} onBack={vi.fn()} />)

    // en 名が無いので ja 名にフォールバック。slug は露出しない。
    expect(screen.getByText('モデル評価')).toBeInTheDocument()
    expect(screen.queryByText('model-evaluation')).toBeNull()
  })

  it('locale=ja で ja 名が欠落し en 名のみの topic は en 名にフォールバックする（slug を露出しない）', () => {
    // 回帰: 旧実装は ja 表示時に ja→slug でフォールバックし英名を出さなかった
    useLocaleStore.setState({ locale: 'ja' })
    const result = buildQuizResult([
      {
        topic_slug: 'ai-safety',
        names: [{ locale: 'en', name: 'AI Safety' }],
        correct_count: 1,
        total_count: 2,
      },
    ])

    render(<QuizResultScreen result={result} onRetry={vi.fn()} onBack={vi.fn()} />)

    expect(screen.getByText('AI Safety')).toBeInTheDocument()
    expect(screen.queryByText('ai-safety')).toBeNull()
  })

  it('両 locale 欠落の topic はスコア行を描画せず、兄弟 topic は表示される', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    useLocaleStore.setState({ locale: 'ja' })
    const result = buildQuizResult([
      {
        topic_slug: 'transformer-architecture',
        names: [{ locale: 'ja', name: 'Transformerアーキテクチャ' }],
        correct_count: 3,
        total_count: 4,
      },
      {
        topic_slug: 'orphan-topic',
        names: [],
        correct_count: 0,
        total_count: 1,
      },
    ])

    render(<QuizResultScreen result={result} onRetry={vi.fn()} onBack={vi.fn()} />)

    // 正常 topic は表示される
    expect(screen.getByText('Transformerアーキテクチャ')).toBeInTheDocument()
    // 両 locale 欠落 topic は slug も含めて非表示
    expect(screen.queryByText('orphan-topic')).toBeNull()
    // 欠落 topic のスコア（0/1）は描画されない
    expect(screen.queryByText(/0\/1/)).toBeNull()
    // resolveTopicName が null 時に ops 警告を出している
    expect(warnSpy).toHaveBeenCalled()
  })

  describe('問題の出典', () => {
    const withSource = (source: QuizSessionResponse['answers'][number]['source']) => ({
      ...mockResult,
      answers: [{ ...mockResult.answers[0]!, source }, ...mockResult.answers.slice(1)],
    })

    it('出典を開くと、記録された教材・言語版・revision・ページをそのまま渡す（表示言語で選び直さない）', () => {
      render(
        <QuizResultScreen
          result={withSource({
            material_id: 'mat-1',
            document_id: 'doc-en',
            revision_id: 'rev-1',
            page_number: 3,
            title: 'Lecture slides',
            excerpt: '抜粋',
          })}
          onRetry={vi.fn()}
          onBack={vi.fn()}
        />
      )

      fireEvent.click(screen.getByRole('button', { name: /Lecture slides/ }))

      expect(screen.getByTestId('citation-preview')).toBeInTheDocument()
      expect(previewDialog.lastSource).toMatchObject({
        title: 'Lecture slides',
        excerpt: '抜粋',
        materialId: 'mat-1',
        documentId: 'doc-en',
        revisionId: 'rev-1',
        pageNumber: 3,
      })
    })

    it('元の言語版が削除された出典は、問題本文を残したまま記録なしと表示する', () => {
      render(
        <QuizResultScreen
          result={withSource({
            material_id: null,
            document_id: null,
            title: 'Lecture slides',
            excerpt: '抜粋',
          })}
          onRetry={vi.fn()}
          onBack={vi.fn()}
        />
      )

      expect(screen.getByText('問題1のテキスト')).toBeInTheDocument()
      expect(screen.getByText('出典の記録なし')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /Lecture slides/ })).not.toBeInTheDocument()
    })
  })
})
