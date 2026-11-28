import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { applyLocale } from '@/lib/i18n'
import type { ShowcaseEntry } from '../constants'
import { UpdateShowcase } from './UpdateShowcase'

const ENTRY = vi.hoisted<ShowcaseEntry>(() => ({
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
    ],
  },
}))

vi.mock('../hooks/useUpdateShowcase', () => ({
  useUpdateShowcase: () => ({
    entry: ENTRY,
    isBannerVisible: true,
    isDialogOpen: false,
    openShowcase: vi.fn(),
    closeShowcase: vi.fn(),
    dismissBanner: vi.fn(),
  }),
}))

describe('UpdateShowcase', () => {
  beforeEach(() => {
    applyLocale('ja')
  })

  it('未読のアップデートがあれば、バナーを出す', () => {
    render(<UpdateShowcase hideBanner={false} />)

    expect(screen.getByText('Colab で実行できるようになりました')).toBeInTheDocument()
  })

  it('シェルがバナーを隠すよう求めているあいだは、バナーを出さない', () => {
    render(<UpdateShowcase hideBanner={true} />)

    expect(screen.queryByText('Colab で実行できるようになりました')).not.toBeInTheDocument()
  })
})
