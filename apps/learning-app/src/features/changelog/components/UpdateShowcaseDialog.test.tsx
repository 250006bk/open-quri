import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { applyLocale } from '@/lib/i18n'
import type { ShowcaseEntry } from '../constants'
import { UpdateShowcaseDialog } from './UpdateShowcaseDialog'

// 実辞書は ja / en のみのため、辞書のある第三の UI 言語として部分的な fr 辞書を足す
vi.mock('@/i18n/dictionaries', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/i18n/dictionaries')>()
  const { dictionaries, UI_LOCALES, hasUiDictionary, toUiLocale, resolveMessage } =
    actual.buildDictionaries({
      './locales/ja.json': actual.dictionaries.get('ja'),
      './locales/en.json': actual.dictionaries.get('en'),
      './locales/fr.json': { changelog_showcase_next: 'Suivant' },
    })
  return { ...actual, dictionaries, UI_LOCALES, hasUiDictionary, toUiLocale, resolveMessage }
})

const ENTRY: ShowcaseEntry = {
  date: '2026-06-18',
  type: 'feature',
  title: { ja: 'Colab で実行できるようになりました', en: 'You can now run it in Colab' },
  description: { ja: '', en: '' },
  categories: [{ ja: '教材', en: 'Materials' }],
  showcase: {
    id: 'test-showcase',
    steps: [
      {
        image: '/showcase/step-01.webp',
        title: { ja: '教材を開く', en: 'Open the material' },
        description: { ja: '教材一覧から選びます。', en: 'Pick it from the list.' },
      },
      {
        image: '/showcase/step-02.webp',
        title: { ja: 'コードを実行する', en: 'Run the code' },
        description: { ja: '自由に書き換えられます。', en: 'You can edit it freely.' },
      },
    ],
  },
}

function renderDialog(onOpenChange = vi.fn()) {
  render(<UpdateShowcaseDialog entry={ENTRY} open={true} onOpenChange={onOpenChange} />)
  return { onOpenChange, user: userEvent.setup() }
}

describe('UpdateShowcaseDialog', () => {
  beforeEach(() => {
    applyLocale('ja')
  })

  it('開いた直後から 1 枚目の画像・見出し・説明が出る', () => {
    renderDialog()

    expect(screen.getByRole('heading', { name: '教材を開く' })).toBeInTheDocument()
    expect(screen.getByText('教材一覧から選びます。')).toBeInTheDocument()
    expect(screen.getByRole('presentation', { hidden: true })).toHaveAttribute(
      'src',
      '/showcase/step-01.webp'
    )
  })

  it('「次へ」で次の枚へ進む', async () => {
    const { user } = renderDialog()

    await user.click(screen.getByRole('button', { name: /次へ/ }))

    expect(screen.getByRole('heading', { name: 'コードを実行する' })).toBeInTheDocument()
    expect(screen.getByText('自由に書き換えられます。')).toBeInTheDocument()
  })

  it('「戻る」で前のページに戻る', async () => {
    const { user } = renderDialog()

    await user.click(screen.getByRole('button', { name: /次へ/ }))
    await user.click(screen.getByRole('button', { name: /戻る/ }))

    expect(screen.getByRole('heading', { name: '教材を開く' })).toBeInTheDocument()
  })

  it('左右の矢印キーでページを送れる', async () => {
    const { user } = renderDialog()

    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('heading', { name: 'コードを実行する' })).toBeInTheDocument()

    await user.keyboard('{ArrowLeft}')
    expect(screen.getByRole('heading', { name: '教材を開く' })).toBeInTheDocument()
  })

  it('先頭で左キー・末尾で右キーを押しても、範囲外に出ない', async () => {
    const { user } = renderDialog()

    await user.keyboard('{ArrowLeft}')
    expect(screen.getByRole('heading', { name: '教材を開く' })).toBeInTheDocument()

    await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}')
    expect(screen.getByRole('heading', { name: 'コードを実行する' })).toBeInTheDocument()
  })

  it('最終ページのボタンは「完了」になり、押すと閉じる', async () => {
    const { onOpenChange, user } = renderDialog()

    await user.keyboard('{ArrowRight}')
    await user.click(screen.getByRole('button', { name: '完了' }))

    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('右上の ✕ で閉じる。ラベルは表示中の言語で読める', async () => {
    const { onOpenChange, user } = renderDialog()

    await user.click(screen.getByRole('button', { name: '閉じる' }))

    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('オーバーレイのクリックで閉じる', async () => {
    const { onOpenChange, user } = renderDialog()

    await user.click(document.querySelector('[data-slot="dialog-overlay"]')!)

    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('Esc で閉じる', async () => {
    const { onOpenChange, user } = renderDialog()

    await user.keyboard('{Escape}')

    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('1 ページ目では「戻る」を押せない', () => {
    renderDialog()

    expect(screen.getByRole('button', { name: /戻る/ })).toBeDisabled()
  })

  it('1 枚だけの告知は、開いた直後のボタンが「完了」になる', async () => {
    const onOpenChange = vi.fn()
    const user = userEvent.setup()
    render(
      <UpdateShowcaseDialog
        entry={{ ...ENTRY, showcase: { ...ENTRY.showcase, steps: [ENTRY.showcase.steps[0]] } }}
        open={true}
        onOpenChange={onOpenChange}
      />
    )

    expect(screen.getByRole('heading', { name: '教材を開く' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '完了' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('画像が読み込めなくても、見出し・説明・ページ送りは使える', async () => {
    const { user } = renderDialog()

    await user.keyboard('{ArrowRight}')
    const image = screen.getByRole('presentation', { hidden: true })
    fireEvent.error(image)

    expect(screen.getByRole('heading', { name: 'コードを実行する' })).toBeInTheDocument()
    expect(screen.getByText('自由に書き換えられます。')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '完了' })).toBeEnabled()
  })

  it('閉じて開き直すと 1 枚目から始まる', async () => {
    const user = userEvent.setup()
    const { rerender } = render(
      <UpdateShowcaseDialog entry={ENTRY} open={true} onOpenChange={vi.fn()} />
    )
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('heading', { name: 'コードを実行する' })).toBeInTheDocument()

    rerender(<UpdateShowcaseDialog entry={ENTRY} open={false} onOpenChange={vi.fn()} />)
    rerender(<UpdateShowcaseDialog entry={ENTRY} open={true} onOpenChange={vi.fn()} />)

    expect(screen.getByRole('heading', { name: '教材を開く' })).toBeInTheDocument()
  })

  it('locale=en では英語の文言と英語のコンテンツを表示する', () => {
    applyLocale('en')
    renderDialog()

    expect(screen.getByRole('heading', { name: 'Open the material' })).toBeInTheDocument()
    expect(screen.getByText('Pick it from the list.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Next/ })).toBeInTheDocument()
  })

  it('辞書のある ja / en 以外の言語 (fr) では、ラベルは fr の辞書、告知の本文は英語で表示する', () => {
    applyLocale('fr')
    renderDialog()

    expect(screen.getByRole('button', { name: /Suivant/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Open the material' })).toBeInTheDocument()
    expect(screen.getByText('Pick it from the list.')).toBeInTheDocument()
    expect(screen.queryByText('教材を開く')).not.toBeInTheDocument()
  })
})
