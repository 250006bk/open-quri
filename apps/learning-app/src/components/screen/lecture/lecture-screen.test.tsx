import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { LectureScreen } from './lecture-screen'
import type { MaterialItem } from './lecture-screen'

const baseMaterial: MaterialItem = {
  id: 'mat-1',
  title: 'サンプル教材',
  documentType: 'file',
  description: 'PDF · 1ページ',
  externalUrl: null,
  googleDriveFileId: null,
  isIndexingSkipped: false,
  downloadable: false,
}

describe('LectureScreen', () => {
  describe('material notice (チャット参照対象外サブラベル)', () => {
    it('isIndexingSkipped=true の教材に「チャット参照対象外」のサブラベルを表示する', () => {
      render(
        <LectureScreen
          title="サンプル講義"
          materials={[{ ...baseMaterial, isIndexingSkipped: true }]}
        />
      )
      expect(
        screen.getByText('この資料に対する質問は現在サポートされていません')
      ).toBeInTheDocument()
    })

    it('isIndexingSkipped=false の教材ではサブラベルを表示しない', () => {
      render(
        <LectureScreen
          title="サンプル講義"
          materials={[{ ...baseMaterial, isIndexingSkipped: false }]}
        />
      )
      expect(
        screen.queryByText('この資料に対する質問は現在サポートされていません')
      ).not.toBeInTheDocument()
    })
  })

  describe('コース単位の理解度チェック非表示 (isQuizDisabled)', () => {
    const attemptedSummary = {
      bestScore: 8,
      bestTotal: 10,
      attemptCount: 2,
      topics: [],
    }

    it('isQuizDisabled=true のとき未受験カードを表示しない', () => {
      render(
        <LectureScreen
          title="サンプル講義"
          materials={[baseMaterial]}
          quizSummary={null}
          isQuizAvailable={true}
          isQuizDisabled={true}
        />
      )
      expect(screen.queryByText('チェックを受ける')).not.toBeInTheDocument()
      expect(screen.queryByText('この講義の理解度をチェックしましょう')).not.toBeInTheDocument()
    })

    it('isQuizDisabled=true のとき isQuizAvailable=false でも「準備中」カードを表示しない', () => {
      render(
        <LectureScreen
          title="サンプル講義"
          materials={[baseMaterial]}
          quizSummary={null}
          isQuizAvailable={false}
          isQuizDisabled={true}
        />
      )
      expect(screen.queryByText('準備中')).not.toBeInTheDocument()
      expect(screen.queryByText('理解度チェック')).not.toBeInTheDocument()
    })

    it('isQuizDisabled=true のとき受験済み詳細カードと受験履歴を表示しない', () => {
      render(
        <LectureScreen
          title="サンプル講義"
          materials={[baseMaterial]}
          quizSummary={attemptedSummary}
          quizSessions={[
            {
              sessionId: 's-1',
              score: 8,
              totalQuestions: 10,
              createdAt: '2026-07-01T10:00:00+09:00',
            },
          ]}
          isQuizAvailable={true}
          isQuizDisabled={true}
        />
      )
      expect(screen.queryByText('80%')).not.toBeInTheDocument()
      expect(screen.queryByText('理解度チェック')).not.toBeInTheDocument()
      expect(screen.queryByText('受験履歴')).not.toBeInTheDocument()
    })

    it('isQuizDisabled=false のときは従来どおり未受験カードを表示する', () => {
      render(
        <LectureScreen
          title="サンプル講義"
          materials={[baseMaterial]}
          quizSummary={null}
          isQuizAvailable={true}
          isQuizDisabled={false}
        />
      )
      expect(screen.getByText('チェックを受ける')).toBeInTheDocument()
    })

    it('isQuizDisabled 未指定のときは従来どおり未受験カードを表示する', () => {
      render(<LectureScreen title="サンプル講義" materials={[baseMaterial]} quizSummary={null} />)
      expect(screen.getByText('チェックを受ける')).toBeInTheDocument()
    })
  })
})
