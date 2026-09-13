import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useLocaleStore } from '@/stores/localeStore'
import type { ChangelogEntry } from '@/features/changelog'
import ChangelogPage from './ChangelogPage'

// vi.mock はファイル先頭へ巻き上げられるため、参照する値も hoisted で作る
const { WITH_SHOWCASE, WITHOUT_SHOWCASE } = vi.hoisted(() => {
  const withShowcase: ChangelogEntry = {
    date: '2026-08-16',
    type: 'feature',
    title: { ja: '紹介つきの更新', en: 'Update with a walkthrough' },
    description: { ja: '更新履歴の説明文', en: 'Changelog description' },
    categories: [{ ja: '教材', en: 'Materials' }],
    showcase: {
      id: 'test-showcase',
      steps: [
        {
          image: '/showcase/step-01.webp',
          title: { ja: '教材を開く', en: 'Open a material' },
          description: { ja: 'ステップの説明', en: 'Step description' },
        },
      ],
    },
  }
  const withoutShowcase: ChangelogEntry = {
    date: '2026-08-01',
    type: 'fix',
    title: { ja: '紹介なしの更新', en: 'Update without a walkthrough' },
    description: { ja: 'こちらは紹介を持たない', en: 'This one has no walkthrough' },
    categories: [{ ja: 'AIチャット', en: 'AI chat' }],
  }
  return { WITH_SHOWCASE: withShowcase, WITHOUT_SHOWCASE: withoutShowcase }
})

vi.mock('@/features/changelog', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/changelog')>()),
  changelogEntries: [WITH_SHOWCASE, WITHOUT_SHOWCASE],
  roadmapItems: [],
}))

describe('ChangelogPage — 紹介の見返し導線', () => {
  beforeEach(() => {
    useLocaleStore.getState().setLocale('ja')
  })

  it('紹介を持つ更新には開くボタンを出す', () => {
    render(<ChangelogPage />)

    expect(screen.getByRole('button', { name: '紹介を見る' })).toBeInTheDocument()
  })

  it('紹介を持たない更新にはボタンを出さない', () => {
    render(<ChangelogPage />)

    expect(screen.getAllByRole('button', { name: '紹介を見る' })).toHaveLength(1)
    expect(screen.getByText('こちらは紹介を持たない')).toBeInTheDocument()
  })

  it('ボタンを押すとショーケースが 1 枚目から開く', async () => {
    const user = userEvent.setup()
    render(<ChangelogPage />)

    await user.click(screen.getByRole('button', { name: '紹介を見る' }))

    expect(screen.getByRole('heading', { name: '教材を開く' })).toBeInTheDocument()
    expect(screen.getByText('ステップの説明')).toBeInTheDocument()
  })

  it('閉じるとショーケースが消え、更新履歴に戻る', async () => {
    const user = userEvent.setup()
    render(<ChangelogPage />)

    await user.click(screen.getByRole('button', { name: '紹介を見る' }))
    await user.keyboard('{Escape}')

    expect(screen.queryByRole('heading', { name: '教材を開く' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '紹介を見る' })).toBeInTheDocument()
  })

  it('locale=en でも英語のボタンを出す', () => {
    useLocaleStore.getState().setLocale('en')

    render(<ChangelogPage />)

    expect(screen.getByRole('button', { name: 'View the walkthrough' })).toBeInTheDocument()
  })
})
