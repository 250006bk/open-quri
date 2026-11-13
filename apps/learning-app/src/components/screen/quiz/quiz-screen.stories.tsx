import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from '@quri/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { QuizScreen } from './quiz-screen'
import { ImmersiveLayout } from '@/components/layout/ImmersiveLayout'
import { QuestionCard, QuizTimer, QuizProgressBar } from '@/features/quiz'
import type { QuestionType } from '@/features/quiz'

const meta = {
  title: 'Screens/QuizScreen',
  component: QuizScreen,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof QuizScreen>

export default meta
type Story = StoryObj<typeof meta>

const STORY_NOW = Date.now()

/**
 * 回答画面のラッパー（useState を使うため独立コンポーネント化）
 *
 * QuizAnswerScreen は presentational component だが、props 数が多いため
 * Storybook では個別コンポーネント（QuestionCard, QuizTimer 等）を手動で組み立てて表示する。
 */
function InteractiveAnswerScreen({
  questionNumber,
  questionType,
  questionText,
  contentLocale,
  topicName,
  options,
  total,
  answeredCount,
}: {
  questionNumber: number
  questionType: QuestionType
  questionText: string
  contentLocale?: string
  topicName: string
  options?: string[]
  total: number
  answeredCount: number
}) {
  const [selected, setSelected] = useState<string[]>([])
  const currentIndex = questionNumber - 1
  const answeredIndices = new Set(Array.from({ length: answeredCount }, (_, i) => i))

  return (
    <ImmersiveLayout onClose={() => alert('中断確認')}>
      <div className="h-full" onClick={(e) => e.stopPropagation()}>
        <div className="h-full overflow-y-auto p-4">
          <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col justify-center">
            <QuestionCard
              questionNumber={questionNumber}
              questionType={questionType}
              questionText={questionText}
              contentLocale={contentLocale}
              topicName={topicName}
              options={options}
              selectedAnswers={selected}
              onAnswerChange={setSelected}
              onConfirm={() => alert('回答')}
              confirmDisabled={selected.length === 0}
              onSkip={() => alert('スキップ')}
            />
            <div className="mt-4 flex items-center justify-between px-2">
              <QuizTimer startedAt={STORY_NOW} />
              <div className="flex items-center gap-3">
                <span className="text-sm text-muted-foreground">
                  {questionNumber} / {total}問
                </span>
                <QuizProgressBar
                  total={total}
                  answeredIndices={answeredIndices}
                  currentIndex={currentIndex}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </ImmersiveLayout>
  )
}

/** 開始画面 */
export const StartScreen: Story = {
  args: {
    onClose: () => alert('閉じる'),
    view: {
      kind: 'start',
      lectureTitle: '第2回 Transformer アーキテクチャ',
      questionCount: 10,
      onStart: () => alert('開始'),
      onBack: () => alert('戻る'),
    } satisfies QuizView,
  },
}

/** 開始画面（長い講義名） */
export const StartScreenLongTitle: Story = {
  args: {
    onClose: () => alert('閉じる'),
    view: {
      kind: 'start',
      lectureTitle: '第12回 大規模言語モデルにおけるファインチューニングとRLHFの最新動向',
      questionCount: 15,
      onStart: () => alert('開始'),
      onBack: () => alert('戻る'),
    } satisfies QuizView,
  },
}

/** 回答画面（Yes/No 問題） */
export const AnsweringYesNo: Story = {
  render: () => (
    <InteractiveAnswerScreen
      questionNumber={3}
      questionType="yes_no"
      questionText="Transformerアーキテクチャは、RNNと異なり並列計算が可能である。"
      topicName="Transformerアーキテクチャ"
      total={10}
      answeredCount={2}
    />
  ),
}

/** 回答画面（複数選択問題） */
export const AnsweringMultipleChoice: Story = {
  render: () => (
    <InteractiveAnswerScreen
      questionNumber={5}
      questionType="multiple_choice"
      questionText="Transformerモデルの特徴として正しいものをすべて選べ。"
      topicName="Transformerアーキテクチャ"
      options={[
        'Self-Attention機構を持つ',
        '並列計算が可能',
        '逐次的にしか計算できない',
        'Positional Encodingを使用する',
      ]}
      total={10}
      answeredCount={4}
    />
  ),
}

/** 回答画面（長い問題文） */
export const AnsweringLongQuestion: Story = {
  render: () => (
    <InteractiveAnswerScreen
      questionNumber={7}
      questionType="yes_no"
      questionText="RLHF（Reinforcement Learning from Human Feedback）は、人間の評価者が生成されたテキストの品質を比較評価し、その評価データを用いて報酬モデルを学習させ、さらにその報酬モデルを使ってPPO（Proximal Policy Optimization）アルゴリズムにより言語モデルのパラメータを最適化する手法であり、InstructGPTやChatGPTの開発において中核的な役割を果たした。"
      topicName="学習手法"
      total={10}
      answeredCount={6}
    />
  ),
}

/** 結果画面 */
export const ResultScreen: Story = {
  render: () => (
    <QuizScreen
      onClose={() => alert('閉じる')}
      view={{
        kind: 'result',
        result: {
          session_id: 'session-1',
          score: 7,
          total_questions: 10,
          total_elapsed_ms: 38500,
          answers: [
            {
              question_id: 'q-1',
              question_text: 'Transformerアーキテクチャは、RNNと異なり並列計算が可能である。',
              question_type: 'yes_no',
              is_skipped: false,
              is_correct: true,
              answer: 'yes',
              correct_answer: 'yes',
              explanation:
                'Transformer は Self-Attention によりシーケンス全体を一度に処理でき、RNN のような逐次計算が不要なため、GPU での並列計算が効率的に行えます。',
              elapsed_ms: 3500,
              topics: [
                {
                  slug: 'transformer-architecture',
                  names: [{ locale: 'ja', name: 'Transformerアーキテクチャ' }],
                },
              ],
            },
            {
              question_id: 'q-2',
              question_text: 'GPTシリーズはEncoder-only Transformerを採用している。',
              question_type: 'yes_no',
              is_skipped: false,
              is_correct: false,
              answer: 'yes',
              correct_answer: 'no',
              explanation: null,
              elapsed_ms: 4200,
              topics: [
                {
                  slug: 'large-language-models',
                  names: [{ locale: 'ja', name: '大規模言語モデル' }],
                },
              ],
            },
            {
              question_id: 'q-3',
              question_text:
                'Self-Attentionでは、入力シーケンス内の各トークンが他のすべてのトークンと関連性を計算する。',
              question_type: 'yes_no',
              is_skipped: false,
              is_correct: true,
              answer: 'yes',
              correct_answer: 'yes',
              explanation:
                'Self-Attention は Query / Key / Value を用いてシーケンス内の全トークンペアの関連度を計算するため、長距離依存も直接捉えられます。',
              elapsed_ms: 2800,
              topics: [
                {
                  slug: 'transformer-architecture',
                  names: [{ locale: 'ja', name: 'Transformerアーキテクチャ' }],
                },
              ],
            },
            {
              question_id: 'q-4',
              question_text: 'BERTは左から右へ一方向にトークンを処理するモデルである。',
              question_type: 'yes_no',
              is_skipped: true,
              is_correct: false,
              correct_answer: 'no',
              explanation:
                'BERT は Masked Language Model により左右両方向の文脈を同時に学習する双方向 Encoder であり、一方向の自己回帰モデルとは異なります。',
              elapsed_ms: 2000,
              topics: [
                {
                  slug: 'large-language-models',
                  names: [{ locale: 'ja', name: '大規模言語モデル' }],
                },
              ],
            },
            {
              question_id: 'q-5',
              question_text:
                'ファインチューニングでは、事前学習済みモデルの重みを初期値として使用する。',
              question_type: 'yes_no',
              is_skipped: false,
              is_correct: true,
              answer: 'yes',
              correct_answer: 'yes',
              explanation:
                '事前学習で得た汎用的な表現を出発点とし、下流タスクのデータで重みを微調整することで少量データでも高い精度が得られます。',
              elapsed_ms: 3200,
              topics: [
                {
                  slug: 'training-techniques',
                  names: [{ locale: 'ja', name: '学習手法' }],
                },
              ],
            },
            {
              question_id: 'q-6',
              question_text: 'RLHFは、LLMの出力を人間の好みに合わせるために用いられる。',
              question_type: 'yes_no',
              is_skipped: false,
              is_correct: true,
              answer: 'yes',
              correct_answer: 'yes',
              explanation: null,
              elapsed_ms: 4100,
              topics: [
                {
                  slug: 'training-techniques',
                  names: [{ locale: 'ja', name: '学習手法' }],
                },
              ],
            },
            {
              question_id: 'q-7',
              question_text: 'RAGは、外部知識ベースを参照せずに回答を生成する手法である。',
              question_type: 'yes_no',
              is_skipped: false,
              is_correct: true,
              answer: 'no',
              correct_answer: 'no',
              explanation:
                'RAG (Retrieval-Augmented Generation) は外部知識ベースから関連文書を検索し、その内容を context として LLM に渡してから回答を生成します。',
              elapsed_ms: 5200,
              topics: [
                {
                  slug: 'large-language-models',
                  names: [{ locale: 'ja', name: '大規模言語モデル' }],
                },
              ],
            },
            {
              question_id: 'q-8',
              question_text: 'Positional Encodingは、トークンの位置情報をモデルに与える。',
              question_type: 'yes_no',
              is_skipped: false,
              is_correct: true,
              answer: 'yes',
              correct_answer: 'yes',
              explanation: null,
              elapsed_ms: 2500,
              topics: [
                {
                  slug: 'transformer-architecture',
                  names: [{ locale: 'ja', name: 'Transformerアーキテクチャ' }],
                },
              ],
            },
            {
              question_id: 'q-9',
              question_text:
                'LoRAはモデル全体のパラメータを更新するファインチューニング手法である。',
              question_type: 'yes_no',
              is_skipped: false,
              is_correct: false,
              answer: 'yes',
              correct_answer: 'no',
              explanation:
                'LoRA は低ランク行列を追加学習することで元モデルの重みは凍結したまま少量パラメータのみを更新する PEFT 手法です。',
              elapsed_ms: 7500,
              topics: [
                {
                  slug: 'training-techniques',
                  names: [{ locale: 'ja', name: '学習手法' }],
                },
              ],
            },
            {
              question_id: 'q-10',
              question_text: 'ハルシネーションとは、LLMが事実と異なる情報を生成する現象である。',
              question_type: 'yes_no',
              is_skipped: false,
              is_correct: true,
              answer: 'yes',
              correct_answer: 'yes',
              explanation: null,
              elapsed_ms: 3500,
              topics: [
                {
                  slug: 'large-language-models',
                  names: [{ locale: 'ja', name: '大規模言語モデル' }],
                },
              ],
            },
          ],
          topic_scores: [
            {
              topic_slug: 'transformer-architecture',
              names: [{ locale: 'ja', name: 'Transformerアーキテクチャ' }],
              correct_count: 3,
              total_count: 3,
            },
            {
              topic_slug: 'large-language-models',
              names: [{ locale: 'ja', name: '大規模言語モデル' }],
              correct_count: 2,
              total_count: 4,
            },
            {
              topic_slug: 'training-techniques',
              names: [{ locale: 'ja', name: '学習手法' }],
              correct_count: 2,
              total_count: 3,
            },
          ],
        },
        onRetry: () => alert('もう一度受ける'),
        onBack: () => alert('講義に戻る'),
      }}
    />
  ),
}

/** エラー: 問題数不足 (422) */
export const ErrorInsufficientQuestions: Story = {
  args: {
    onClose: () => alert('閉じる'),
    view: {
      kind: 'insufficientQuestions',
      onBack: () => alert('講義に戻る'),
    } satisfies QuizView,
  },
}

/** エラー: 講義が見つからない (404) */
export const ErrorLectureNotFound: Story = {
  args: {
    onClose: () => alert('講義一覧へ'),
    view: {
      kind: 'notFound',
      onBack: () => alert('講義一覧へ戻る'),
    } satisfies QuizView,
  },
}

/** 中断確認ダイアログ（回答中に×ボタンを押した場合） */
export const AbortConfirmation: Story = {
  render: () => {
    return (
      <ImmersiveLayout onClose={() => {}}>
        <div className="h-full" onClick={(e) => e.stopPropagation()}>
          <InteractiveAnswerScreen
            questionNumber={3}
            questionType="yes_no"
            questionText="Transformerアーキテクチャは、RNNと異なり並列計算が可能である。"
            topicName="Transformerアーキテクチャ"
            total={10}
            answeredCount={2}
          />
        </div>
        <Dialog open={true} onOpenChange={() => {}}>
          <DialogContent showCloseButton={false}>
            <DialogHeader>
              <DialogTitle>中断しますか？</DialogTitle>
              <DialogDescription>回答データは保存されません</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => alert('続ける')}>
                続ける
              </Button>
              <Button variant="destructive" onClick={() => alert('中断')}>
                中断
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </ImmersiveLayout>
    )
  },
}

/** 読み込み中 */
export const Loading: Story = {
  args: {
    onClose: () => alert('閉じる'),
    view: { kind: 'loading' } satisfies QuizView,
  },
}

/** 予期しないエラー */
export const UnexpectedError: Story = {
  args: {
    onClose: () => alert('閉じる'),
    view: {
      kind: 'unexpectedError',
      message: 'Internal Server Error',
      onRetry: () => alert('再試行'),
    } satisfies QuizView,
  },
}

/** 問題文は URL から始まるアラビア語で、周囲のクイズ UI は英語で表示される。 */
export const ArabicUrlLeadingQuestion: Story = {
  globals: { locale: 'en' },
  render: () => (
    <InteractiveAnswerScreen
      questionNumber={1}
      questionType="yes_no"
      questionText="https://example.com مدخل إلى التعلم الآلي"
      contentLocale="ar"
      topicName="Machine Learning"
      total={10}
      answeredCount={0}
    />
  ),
}
