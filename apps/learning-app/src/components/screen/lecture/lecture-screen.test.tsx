import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { LectureScreen } from './lecture-screen'
import type { MaterialItem } from './lecture-screen'

const baseMaterial: MaterialItem = {
  id: 'mat-1',
  title: 'サンプル教材',
  documentType: 'file',
  fileType: 'pdf',
  thumbnailUrl: null,
  description: 'PDF · 1ページ',
  externalUrl: null,
  isIndexingSkipped: false,
  downloadable: false,
}

describe('LectureScreen', () => {
  it('新レイアウト未指定なら資料カードを2列で表示し、種別アイコンを出さない', () => {
    render(<LectureScreen title="サンプル講義" materials={[baseMaterial]} />)

    const grid = screen.getByText('サンプル教材').closest('.grid')
    expect(grid).toHaveClass('sm:grid-cols-2')
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('新レイアウトなら資料カードを入力欄と同じ幅の3列で表示し、種別アイコンを出す', () => {
    render(<LectureScreen title="サンプル講義" materials={[baseMaterial]} materialCardLayout />)

    const card = screen.getByText('サンプル教材').closest('[data-card-body]')?.parentElement
    const grid = card?.parentElement
    expect(grid).toHaveClass('sm:grid-cols-3')
    expect(screen.getByRole('img')).toBeInTheDocument()
  })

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
      fileType: null,
      thumbnailUrl: null,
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

    it('一括ダウンロードを提供できない環境ではボタンを出さない', () => {
      render(
        <LectureScreen
          title="サンプル講義"
          materials={[downloadableFile('mat-1'), downloadableFile('mat-2')]}
          quizSummary={null}
          onDownloadMaterials={() => {}}
          supportsBulkDownload={false}
        />
      )
      expect(screen.queryByRole('button', { name: '一括ダウンロード' })).not.toBeInTheDocument()
    })

    it('一括ダウンロードを提供できない環境でも、カードごとのダウンロードは残す', () => {
      const received: string[][] = []
      render(
        <LectureScreen
          title="サンプル講義"
          materials={[downloadableFile('mat-1'), downloadableFile('mat-2')]}
          quizSummary={null}
          onDownloadMaterials={(targets) => received.push(targets.map((t) => t.id))}
          supportsBulkDownload={false}
        />
      )
      const buttons = screen.getAllByRole('button', { name: 'ダウンロード' })
      expect(buttons).toHaveLength(2)
      fireEvent.click(buttons[0]!)
      expect(received).toEqual([['mat-1']])
    })
  })

  describe('ダウンロード中の表示', () => {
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

    // 保存開始後の進捗・取り消しはブラウザ標準のダウンロード UI に委ねる方針のため、
    // アプリ内には進捗行・中止ボタンを持たない。
    // NOTE: 現実装には該当要素が無いので、これは「仕様として持たない」ことを固定し
    // 将来の再導入に気づくための意図的な negative spec（実装の分岐は検証していない）
    it('処理中でも進捗行・中止ボタンを出さない（カードの状態表示だけ）', () => {
      render(
        <LectureScreen
          title="サンプル講義"
          materials={materials}
          quizSummary={null}
          onDownloadMaterials={() => {}}
          downloadStates={{ 'mat-1': 'started', 'mat-2': 'downloading', 'mat-3': 'queued' }}
        />
      )
      expect(screen.queryByRole('status')).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: '中止' })).not.toBeInTheDocument()
    })

    it('処理中でも一括ダウンロードは押せる（重複は待ち行列側で除外される）', () => {
      const received: string[][] = []
      render(
        <LectureScreen
          title="サンプル講義"
          materials={materials}
          quizSummary={null}
          onDownloadMaterials={(targets) => received.push(targets.map((t) => t.id))}
          downloadStates={{ 'mat-1': 'downloading', 'mat-2': 'queued' }}
        />
      )
      fireEvent.click(screen.getByRole('button', { name: '一括ダウンロード' }))
      expect(received).toEqual([['mat-1', 'mat-2', 'mat-3']])
    })
  })
})
