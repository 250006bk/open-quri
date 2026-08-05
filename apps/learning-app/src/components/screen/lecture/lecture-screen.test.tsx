import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { LectureScreen } from './lecture-screen'
import type { MaterialItem, MaterialDownloadRun } from './lecture-screen'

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

  describe('一括ダウンロードの対象', () => {
    const downloadableFile = (id: string): MaterialItem => ({
      ...baseMaterial,
      id,
      title: `ファイル ${id}`,
      downloadable: true,
    })
    // downloadable は「配布を許可するか」の設定なので、外部リンク教材にも立ちうる
    const downloadableLink = (id: string): MaterialItem => ({
      ...baseMaterial,
      id,
      title: `リンク ${id}`,
      documentType: 'link',
      externalUrl: 'https://example.com/ref',
      downloadable: true,
    })

    it('ダウンロードできるファイルが 1 件しかないときは一括ダウンロードを出さない', () => {
      render(
        <LectureScreen
          title="サンプル講義"
          materials={[downloadableFile('mat-1'), downloadableLink('mat-2')]}
          quizSummary={null}
          onDownloadMaterials={() => {}}
        />
      )
      expect(screen.queryByRole('button', { name: '一括ダウンロード' })).not.toBeInTheDocument()
    })

    it('ダウンロードできるファイルが 2 件以上あるときは一括ダウンロードを出す', () => {
      render(
        <LectureScreen
          title="サンプル講義"
          materials={[downloadableFile('mat-1'), downloadableFile('mat-2')]}
          quizSummary={null}
          onDownloadMaterials={() => {}}
        />
      )
      expect(screen.getByRole('button', { name: '一括ダウンロード' })).toBeInTheDocument()
    })

    it('一括ダウンロードは外部リンク教材を対象に含めない', () => {
      const received: string[][] = []
      render(
        <LectureScreen
          title="サンプル講義"
          materials={[
            downloadableFile('mat-1'),
            downloadableLink('mat-2'),
            downloadableFile('mat-3'),
          ]}
          quizSummary={null}
          onDownloadMaterials={(targets) => received.push(targets.map((t) => t.id))}
        />
      )
      fireEvent.click(screen.getByRole('button', { name: '一括ダウンロード' }))
      expect(received).toEqual([['mat-1', 'mat-3']])
    })
  })

  describe('ダウンロードの進捗表示', () => {
    const downloadableFile = (id: string): MaterialItem => ({
      ...baseMaterial,
      id,
      title: `ファイル ${id}`,
      downloadable: true,
    })
    const materials = [
      downloadableFile('mat-1'),
      downloadableFile('mat-2'),
      downloadableFile('mat-3'),
    ]

    function renderWithRun(run: Partial<MaterialDownloadRun>, states = {}) {
      render(
        <LectureScreen
          title="サンプル講義"
          materials={materials}
          quizSummary={null}
          onDownloadMaterials={() => {}}
          onStopDownload={() => {}}
          downloadStates={states}
          downloadRun={{ total: 0, done: 0, failed: 0, stopped: 0, running: false, ...run }}
        />
      )
    }

    it('実行中は何件目を処理しているかを出す', () => {
      renderWithRun({ total: 3, done: 1, running: true })
      expect(screen.getByRole('status')).toHaveTextContent('2/3件 ダウンロード中…')
    })

    // 保存の起動までしか観測できない（anchor.click() は成否を返さず、転送はブラウザの管轄）ので
    // 「完了しました」とは言い切らない
    it('全件成功したときは開始した件数を出す', () => {
      renderWithRun({ total: 2, done: 2 })
      expect(screen.getByRole('status')).toHaveTextContent('2件のダウンロードを開始しました')
      expect(screen.getByRole('status')).not.toHaveTextContent('完了しました')
    })

    it('失敗した資料があるときは「完了」に数えず、成功と失敗の内訳を出す', () => {
      renderWithRun({ total: 2, done: 1, failed: 1 })
      expect(screen.getByRole('status')).toHaveTextContent(
        'ダウンロードが終わりました（成功 1件・失敗 1件）'
      )
    })

    it('中止したときは「完了」ではなく中止した件数を出す', () => {
      renderWithRun({ total: 2, done: 2, stopped: 2 })
      const status = screen.getByRole('status')
      expect(status).toHaveTextContent('ダウンロードを中止しました（成功 2件・中止 2件）')
      expect(status).not.toHaveTextContent('完了しました')
    })

    it('前の実行で失敗が残っていても、1 件だけのダウンロードでは進捗行を出さない', () => {
      // 失敗したカードの再試行導線として mat-1 の error は残り続けるが、
      // それは「今の実行」の集計ではないので進捗行に混ぜない
      renderWithRun({ total: 1, running: true }, { 'mat-1': 'error', 'mat-2': 'downloading' })
      expect(screen.queryByRole('status')).not.toBeInTheDocument()
    })

    it('1 件だけの実行でも、失敗したときは画面にテキストで出す', () => {
      // アイコンの色変化だけだと、マウスはホバーしないと分からずタッチでは何も伝わらない。
      // aria-label の変化もスクリーンリーダーには読み上げられないため、テキストを出す
      renderWithRun({ total: 1, failed: 1 })
      expect(screen.getByRole('status')).toHaveTextContent(
        'ダウンロードが終わりました（成功 0件・失敗 1件）'
      )
    })

    it('1 件だけの実行が成功したときは進捗行を出さない', () => {
      renderWithRun({ total: 1, done: 1 })
      expect(screen.queryByRole('status')).not.toBeInTheDocument()
    })

    it('実行していないときは進捗行を出さない', () => {
      render(
        <LectureScreen
          title="サンプル講義"
          materials={materials}
          quizSummary={null}
          onDownloadMaterials={() => {}}
          downloadStates={{ 'mat-1': 'error' }}
        />
      )
      expect(screen.queryByRole('status')).not.toBeInTheDocument()
    })

    it('中止ボタンは実行中だけ出て、押すと onStopDownload を呼ぶ', () => {
      const onStopDownload = vi.fn()
      render(
        <LectureScreen
          title="サンプル講義"
          materials={materials}
          quizSummary={null}
          onDownloadMaterials={() => {}}
          onStopDownload={onStopDownload}
          downloadRun={{ total: 3, done: 1, failed: 0, stopped: 0, running: true }}
        />
      )

      fireEvent.click(screen.getByRole('button', { name: '中止' }))

      expect(onStopDownload).toHaveBeenCalledTimes(1)
    })

    it('実行が終わっていれば中止ボタンを出さない', () => {
      renderWithRun({ total: 3, done: 3 })
      expect(screen.queryByRole('button', { name: '中止' })).not.toBeInTheDocument()
    })
  })
})
