import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, within, waitFor, act } from '@testing-library/react'
import { useLocaleStore } from '@/stores/localeStore'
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
  it('UI 言語が異なっても講義タイトルは翻訳 locale に従う', () => {
    render(
      <LectureScreen
        title="https://example.com — هندسة بنية المحول"
        titleLocale="ar"
        materials={[baseMaterial]}
      />
    )

    expect(screen.getByText('https://example.com — هندسة بنية المحول')).toHaveAttribute(
      'lang',
      'ar'
    )
    expect(screen.getByText('https://example.com — هندسة بنية المحول')).toHaveAttribute(
      'dir',
      'rtl'
    )
  })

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
          onDownloadAllMaterials={() => {}}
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
          onDownloadAllMaterials={() => {}}
        />
      )
      expect(screen.getByRole('button', { name: '一括ダウンロード' })).toBeInTheDocument()
    })

    it('一括ダウンロードは外部リンク教材を対象に含めない', () => {
      const individualReceived: string[][] = []
      const archiveReceived: string[][] = []
      render(
        <LectureScreen
          title="サンプル講義"
          materials={[
            downloadableFile('mat-1'),
            downloadableLink('mat-2'),
            downloadableFile('mat-3'),
          ]}
          quizSummary={null}
          onDownloadMaterials={(targets) => individualReceived.push(targets.map((t) => t.id))}
          onDownloadAllMaterials={(targets) => archiveReceived.push(targets.map((t) => t.id))}
        />
      )
      fireEvent.click(screen.getByRole('button', { name: '一括ダウンロード' }))
      expect(archiveReceived).toEqual([['mat-1', 'mat-3']])
      expect(individualReceived).toEqual([])
    })

    it('ZIP用コールバックがないときは旧式の複数保存へフォールバックしない', () => {
      render(
        <LectureScreen
          title="サンプル講義"
          materials={[downloadableFile('mat-1'), downloadableFile('mat-2')]}
          quizSummary={null}
          onDownloadMaterials={() => {}}
        />
      )
      expect(screen.queryByRole('button', { name: '一括ダウンロード' })).not.toBeInTheDocument()
      expect(screen.getAllByRole('button', { name: 'ダウンロード' })).toHaveLength(2)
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

    // 保存開始後の進捗・中止はブラウザに委ねるため、個別処理には進捗行・中止ボタンを設けない。
    // 内部の分岐ではなく、この非表示仕様を固定し、将来の再導入を検知する。
    it('個別処理ではカードの状態だけを表示し、保存完了を示す進捗は出さない', () => {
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

    it('個別処理中は一括ダウンロードを押せて、全対象をコールバックへ渡す', () => {
      const received: string[][] = []
      render(
        <LectureScreen
          title="サンプル講義"
          materials={materials}
          quizSummary={null}
          onDownloadMaterials={() => {}}
          onDownloadAllMaterials={(targets) => received.push(targets.map((t) => t.id))}
          downloadStates={{ 'mat-1': 'downloading', 'mat-2': 'queued' }}
        />
      )
      fireEvent.click(screen.getByRole('button', { name: '一括ダウンロード' }))
      expect(received).toEqual([['mat-1', 'mat-2', 'mat-3']])
    })

    it.each([
      ['ja', 'downloading', false, '一括ダウンロード', '一括ダウンロードに含まれています'],
      ['ja', 'creating_zip', false, 'ZIPを作成中…', '一括ダウンロードに含まれています'],
      ['en', 'downloading', false, 'Download all', 'Included in the bulk download'],
      ['en', 'creating_zip', false, 'Creating ZIP…', 'Included in the bulk download'],
      ['ja', 'downloading', true, '一括ダウンロード', '一括ダウンロードに含まれています'],
      ['ja', 'creating_zip', true, 'ZIPを作成中…', '一括ダウンロードに含まれています'],
      ['en', 'downloading', true, 'Download all', 'Included in the bulk download'],
      ['en', 'creating_zip', true, 'Creating ZIP…', 'Included in the bulk download'],
    ] as const)(
      '一括処理中（%s・%s・新レイアウト=%s）は対象ファイルだけ個別操作を止める',
      (locale, phase, materialCardLayout, label, individualLabel) => {
        const previousLocale = useLocaleStore.getState().locale
        act(() => useLocaleStore.setState({ locale }))
        try {
          const received: string[][] = []
          const onDownloadMaterials = vi.fn()
          const onLinkMaterialClick = vi.fn()
          const externalMaterial: MaterialItem = {
            ...baseMaterial,
            id: 'external',
            title: '外部リンク',
            documentType: 'link',
            externalUrl: 'https://example.com/ref',
            downloadable: true,
          }
          render(
            <LectureScreen
              title="サンプル講義"
              materials={[...materials, externalMaterial]}
              materialCardLayout={materialCardLayout}
              onDownloadMaterials={onDownloadMaterials}
              onLinkMaterialClick={onLinkMaterialClick}
              onDownloadAllMaterials={(targets) => received.push(targets.map((m) => m.id))}
              archiveDownload={{ phase }}
            />
          )
          const bulk = screen.getByRole('button', { name: label })
          expect(bulk).toHaveAttribute('aria-busy', 'true')
          expect(bulk).toHaveAttribute('aria-disabled', 'true')
          fireEvent.click(bulk)
          expect(received).toEqual([])
          const individualButtons = screen.getAllByRole('button', { name: individualLabel })
          expect(individualButtons).toHaveLength(3)
          for (const button of individualButtons) {
            expect(button).toHaveAttribute('aria-disabled', 'true')
            fireEvent.click(button)
          }
          expect(onDownloadMaterials).not.toHaveBeenCalled()
          const externalLink = screen.getByRole('link', { name: /外部リンク/ })
          expect(externalLink).not.toHaveAttribute('aria-disabled')
          expect(externalLink).toHaveAttribute('href', externalMaterial.externalUrl)
          fireEvent.click(externalLink)
          expect(onLinkMaterialClick).toHaveBeenCalledExactlyOnceWith(externalMaterial)
          expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
          expect(screen.queryByRole('status')).not.toBeInTheDocument()
          expect(screen.queryByText(/教材を取得中/)).not.toBeInTheDocument()
        } finally {
          act(() => useLocaleStore.setState({ locale: previousLocale }))
        }
      }
    )

    it.each([
      { phase: 'started', failedIds: [] },
      { phase: 'started', failedIds: ['mat-1'] },
      { phase: 'error', reason: 'fetch', failedIds: ['mat-1'] },
      { phase: 'error', reason: 'too_large', failedIds: ['mat-1'] },
      { phase: 'error', reason: 'archive', failedIds: ['mat-1'] },
    ] as const)('一括結果 $phase/$reason の後は個別保存を再開できる', async (archiveDownload) => {
      const onDownloadMaterials = vi.fn()
      const props = {
        title: 'サンプル講義',
        materials,
        onDownloadMaterials,
        onDownloadAllMaterials: vi.fn(),
      }
      const { rerender } = render(
        <LectureScreen {...props} archiveDownload={{ phase: 'downloading' }} />
      )
      const individualButtons = screen.getAllByRole('button', {
        name: '一括ダウンロードに含まれています',
      })
      expect(individualButtons).toHaveLength(3)
      for (const button of individualButtons) {
        expect(button).toHaveAttribute('aria-disabled', 'true')
      }

      rerender(<LectureScreen {...props} archiveDownload={archiveDownload} />)
      const dialog = screen.queryByRole('dialog')
      if (dialog) {
        fireEvent.click(within(dialog).getByRole('button', { name: '閉じる' }))
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      }
      const button = screen.getAllByRole('button', { name: 'ダウンロード' })[0]!
      expect(button).not.toHaveAttribute('aria-disabled')
      fireEvent.click(button)
      expect(onDownloadMaterials).toHaveBeenCalledExactlyOnceWith([materials[0]])
    })

    it('ZIPの保存をブラウザへ渡した後は一括ボタンで開始を知らせ、個別ボタンは変えない', () => {
      const received: string[][] = []
      render(
        <LectureScreen
          title="サンプル講義"
          materials={materials}
          onDownloadMaterials={() => {}}
          onDownloadAllMaterials={(targets) => received.push(targets.map((m) => m.id))}
          archiveDownload={{ phase: 'started', failedIds: [] }}
        />
      )
      expect(
        screen.getByRole('button', { name: 'ダウンロードを開始しました' })
      ).not.toHaveAttribute('aria-busy')
      expect(screen.getAllByRole('button', { name: 'ダウンロード' })).toHaveLength(3)
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(screen.queryByRole('status')).not.toBeInTheDocument()
      expect(screen.queryByText('ダウンロードが完了しました')).not.toBeInTheDocument()
      const started = screen.getByRole('button', { name: 'ダウンロードを開始しました' })
      expect(started).toHaveAttribute('aria-disabled', 'true')
      fireEvent.click(started)
      expect(received).toEqual([])
    })

    it('開始表示を5秒後に通常の一括操作へ戻す', () => {
      vi.useFakeTimers()
      try {
        const received: string[][] = []
        render(
          <LectureScreen
            title="サンプル講義"
            materials={materials}
            onDownloadAllMaterials={(targets) => received.push(targets.map((m) => m.id))}
            archiveDownload={{ phase: 'started', failedIds: [] }}
          />
        )
        act(() => vi.advanceTimersByTime(5000))
        const button = screen.getByRole('button', { name: '一括ダウンロード' })
        expect(button).not.toHaveAttribute('aria-disabled')
        fireEvent.click(button)
        expect(received).toEqual([['mat-1', 'mat-2', 'mat-3']])
      } finally {
        vi.useRealTimers()
      }
    })

    it('部分失敗は既存のダイアログで欠落した教材だけ知らせ、閉じた後は再表示しない', async () => {
      const result = { phase: 'started' as const, failedIds: ['mat-3'] }
      const props = {
        title: 'サンプル講義',
        materials,
        onDownloadMaterials: () => {},
        onDownloadAllMaterials: () => {},
      }
      const { rerender } = render(<LectureScreen {...props} archiveDownload={result} />)
      const dialog = screen.getByRole('dialog', {
        name: '一部の教材をダウンロードできませんでした',
      })
      expect(dialog).toHaveTextContent('取得できた教材を含むZIPの保存を開始しました。')
      expect(
        within(dialog)
          .getAllByRole('listitem')
          .map((item) => item.textContent)
      ).toEqual(['ファイル mat-3'])
      expect(within(dialog).getAllByRole('button')).toHaveLength(1)
      fireEvent.click(within(dialog).getByRole('button', { name: '閉じる' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(screen.getByRole('button', { name: '一括ダウンロード' })).toHaveFocus()
      rerender(
        <LectureScreen {...props} archiveDownload={result} downloadStates={{ 'mat-1': 'queued' }} />
      )
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      rerender(
        <LectureScreen
          {...props}
          archiveDownload={{ phase: 'error', reason: 'fetch', failedIds: ['mat-2'] }}
        />
      )
      expect(
        within(screen.getByRole('dialog'))
          .getAllByRole('listitem')
          .map((item) => item.textContent)
      ).toEqual(['ファイル mat-2'])
    })

    it.each([
      ['fetch', '教材を取得できず、保存を開始できませんでした。'],
      ['too_large', '一括ダウンロードは合計100MBまでです。ZIPの保存は開始されていません。'],
      ['archive', 'ZIPの作成・保存準備に失敗しました。ZIPの保存は開始されていません。'],
    ] as const)('一括失敗（%s）は理由と保存できなかった教材名だけ知らせる', (reason, message) => {
      render(
        <LectureScreen
          title="サンプル講義"
          materials={materials}
          onDownloadMaterials={() => {}}
          onDownloadAllMaterials={() => {}}
          archiveDownload={{ phase: 'error', reason, failedIds: ['mat-1', 'mat-2', 'mat-3'] }}
        />
      )
      const dialog = screen.getByRole('dialog', { name: '一括ダウンロードに失敗しました' })
      expect(dialog).toHaveTextContent(message)
      expect(
        within(dialog)
          .getAllByRole('listitem')
          .map((item) => item.textContent)
      ).toEqual(['ファイル mat-1', 'ファイル mat-2', 'ファイル mat-3'])
      expect(within(dialog).getAllByRole('button')).toHaveLength(1)
      expect(within(dialog).getByRole('button', { name: '閉じる' })).toBeInTheDocument()
      expect(within(dialog).queryByText(/個別ダウンロード|再試行/)).not.toBeInTheDocument()
    })
  })
})
