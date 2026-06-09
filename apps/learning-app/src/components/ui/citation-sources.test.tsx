import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CitationSources } from '@/components/ui/citation-sources'
import type { CitationSourceItem } from '@/components/ui/citation-sources'

const makeSources = (overrides: Partial<CitationSourceItem>[] = []): CitationSourceItem[] =>
  overrides.map((o, i) => ({
    title: `教材${i + 1}`,
    excerpt: `抜粋テキスト ${i + 1}`,
    materialId: `material-${i + 1}`,
    ...o,
  }))

describe('CitationSources', () => {
  it('sources が空の場合は何も描画しない', () => {
    const { container } = render(<CitationSources sources={[]} />)

    expect(container.firstChild).toBeNull()
  })

  it('3件のsourcesで「3件の引用元」というトリガーボタンを表示する', () => {
    render(<CitationSources sources={makeSources([{}, {}, {}])} />)

    expect(screen.getByText('3件の引用元')).toBeInTheDocument()
  })

  it('1件のsourcesで「1件の引用元」というトリガーボタンを表示する', () => {
    render(<CitationSources sources={makeSources([{}])} />)

    expect(screen.getByText('1件の引用元')).toBeInTheDocument()
  })

  it('トリガーボタンをクリックすると引用元カードが展開される', async () => {
    const user = userEvent.setup()
    const sources = makeSources([
      { title: '機械学習入門', excerpt: 'MLの基礎について説明します' },
      { title: 'ディープラーニング', excerpt: 'ニューラルネットワークの仕組み' },
    ])

    render(<CitationSources sources={sources} />)

    expect(screen.queryByText('機械学習入門')).not.toBeInTheDocument()

    await user.click(screen.getByText('2件の引用元'))

    expect(screen.getByText('機械学習入門')).toBeInTheDocument()
    expect(screen.getByText('ディープラーニング')).toBeInTheDocument()
  })

  it('展開後にソースカードのタイトル・抜粋・ページ番号が表示される', async () => {
    const user = userEvent.setup()
    const sources: CitationSourceItem[] = [
      {
        title: 'Transformer入門',
        excerpt: 'Attention機構の詳細',
        materialId: 'material-42',
        pageNumber: 15,
      },
    ]

    render(<CitationSources sources={sources} />)
    await user.click(screen.getByText('1件の引用元'))

    expect(screen.getByText('Transformer入門')).toBeVisible()
    expect(screen.getByText('p.15')).toBeVisible()
  })

  it('カードクリックで onSourceClick が呼ばれる', async () => {
    const user = userEvent.setup()
    const onSourceClick = vi.fn()
    const sources: CitationSourceItem[] = [
      { title: '教材A', excerpt: '抜粋A', materialId: 'mat-1', pageNumber: 3 },
    ]

    render(<CitationSources sources={sources} onSourceClick={onSourceClick} />)
    await user.click(screen.getByText('1件の引用元'))
    await user.click(screen.getByText('教材A'))

    expect(onSourceClick).toHaveBeenCalledWith(sources[0])
  })

  it('pageNumber がない場合はページ番号を表示しない', async () => {
    const user = userEvent.setup()
    const sources: CitationSourceItem[] = [
      { title: 'ページなし教材', excerpt: 'ページ番号なしの抜粋', materialId: 'mat-99' },
    ]

    render(<CitationSources sources={sources} />)
    await user.click(screen.getByText('1件の引用元'))

    expect(screen.queryByText(/^p\./)).not.toBeInTheDocument()
  })

  it('複数ソースのうちページ番号を持つものだけページ番号を表示する', async () => {
    const user = userEvent.setup()
    const sources: CitationSourceItem[] = [
      { title: '教材1', excerpt: '抜粋1', materialId: 'mat-1', pageNumber: 5 },
      { title: '教材2', excerpt: '抜粋2', materialId: 'mat-2' },
    ]

    render(<CitationSources sources={sources} />)
    await user.click(screen.getByText('2件の引用元'))

    expect(screen.getByText('p.5')).toBeVisible()
    expect(screen.queryAllByText(/^p\./)).toHaveLength(1)
  })
})
