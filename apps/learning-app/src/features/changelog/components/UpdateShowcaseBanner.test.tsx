import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { applyLocale } from '@/lib/i18n'
import { UpdateShowcaseBanner } from './UpdateShowcaseBanner'

const TITLE = 'PDF教材内のリンクをクリックして開けるようになりました'
const OPEN_NAME = `アップデート情報を見る: ${TITLE}`

function renderBanner() {
  const onOpen = vi.fn()
  const onDismiss = vi.fn()
  render(<UpdateShowcaseBanner title={TITLE} onOpen={onOpen} onDismiss={onDismiss} />)
  return { onOpen, onDismiss, user: userEvent.setup() }
}

describe('UpdateShowcaseBanner', () => {
  beforeEach(() => {
    applyLocale('ja')
  })

  it('固定の見出しと、そのアップデートの題名を並べて表示する', () => {
    renderBanner()

    expect(screen.getByText('アップデート情報')).toBeInTheDocument()
    expect(screen.getByText(TITLE)).toBeInTheDocument()
  })

  it('読み上げ名にアップデートの見出しを含める', () => {
    renderBanner()

    expect(screen.getByRole('button', { name: OPEN_NAME })).toBeInTheDocument()
  })

  it('ホバーで背景色を変えず、題名にセマンティックトークンを使う', () => {
    renderBanner()

    expect(screen.getByRole('button', { name: OPEN_NAME }).className).not.toContain('hover:bg-')
    expect(screen.getByText(TITLE)).toHaveClass('text-xs', 'text-secondary-foreground')
  })

  it('クリックで詳細を開く', async () => {
    const { onOpen, user } = renderBanner()

    await user.click(screen.getByRole('button', { name: OPEN_NAME }))

    expect(onOpen).toHaveBeenCalledTimes(1)
  })

  it('キーボードでフォーカスして Enter で開ける', async () => {
    const { onOpen, user } = renderBanner()

    await user.tab()
    expect(screen.getByRole('button', { name: OPEN_NAME })).toHaveFocus()

    await user.keyboard('{Enter}')
    expect(onOpen).toHaveBeenCalledTimes(1)
  })

  it('閉じるボタンでは開かず、閉じるだけを通知する', async () => {
    const { onOpen, onDismiss, user } = renderBanner()

    await user.click(screen.getByRole('button', { name: 'この案内を閉じる' }))

    expect(onDismiss).toHaveBeenCalledTimes(1)
    expect(onOpen).not.toHaveBeenCalled()
  })
})
