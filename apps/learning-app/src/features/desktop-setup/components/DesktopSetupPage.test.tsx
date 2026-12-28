import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import {
  createDesktopBridge,
  INVALID_API_KEY,
  SETUP_STATUS,
} from '@/stories/fixtures/desktop-bridge'
import type { DesktopBridge, SetupStatus } from '../bridge'
import { DesktopSetupPage } from './DesktopSetupPage'

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn()
})

function open(
  page: 'setup' | 'settings',
  status: SetupStatus,
  replaced: Partial<DesktopBridge> = {}
) {
  const bridge = { ...createDesktopBridge(status), ...replaced }
  render(<DesktopSetupPage page={page} bridge={bridge} />)
  return bridge
}

describe('準備画面', () => {
  it('選んだ方法の操作だけを見せ、API キーで接続すると学習の画面を開く', async () => {
    const openApp = vi.fn(() => Promise.resolve())
    open('setup', SETUP_STATUS.signedIn, { openApp })
    await userEvent.click(await screen.findByRole('radio', { name: 'OpenAIのAPIキー' }))
    expect(screen.queryByRole('button', { name: 'ブラウザでサインイン' })).not.toBeInTheDocument()

    await userEvent.type(screen.getByLabelText('APIキー'), 'sk-right{Enter}')

    await waitFor(() => expect(openApp).toHaveBeenCalledOnce())
  })

  it('準備が済んでいれば、手順を見せずに学習の画面を開く', async () => {
    const openApp = vi.fn(() => Promise.resolve())
    open('setup', SETUP_STATUS.chatgpt, { openApp })

    await waitFor(() => expect(openApp).toHaveBeenCalledOnce())
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('知らせることがあれば、読んでから学習の画面へ進める', async () => {
    const openApp = vi.fn(() => Promise.resolve())
    const { chatgpt } = SETUP_STATUS
    open('setup', { ...chatgpt, ai: { ...chatgpt.ai, storage: 'unsaved' } }, { openApp })
    expect(await screen.findByRole('status')).toHaveTextContent('もう一度接続が必要です。')
    expect(openApp).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Quriを開く' }))

    expect(openApp).toHaveBeenCalledOnce()
  })
})

describe('設定画面', () => {
  it('状態を読めなければ理由を出し、もう一度試すと接続を見せる', async () => {
    const status = vi
      .fn<DesktopBridge['status']>()
      .mockRejectedValueOnce(
        new Error("Error invoking remote method 'setup:status': Error: 途中で止まりました。")
      )
      .mockResolvedValue(SETUP_STATUS.chatgpt)
    open('settings', SETUP_STATUS.chatgpt, { status })
    expect(await screen.findByText('途中で止まりました。')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'もう一度試す' }))

    expect(await screen.findByText('使用中')).toBeInTheDocument()
    expect(screen.queryByText('途中で止まりました。')).not.toBeInTheDocument()
  })

  it('使えない API キーでは理由を出し、閉じると入力を消す', async () => {
    const closeSettings = vi.fn(() => Promise.resolve())
    open('settings', SETUP_STATUS.chatgpt, { closeSettings })
    await userEvent.type(await screen.findByLabelText('APIキー'), `${INVALID_API_KEY}{Enter}`)
    expect(await screen.findByText(/^API キーが正しくないか/)).toBeInTheDocument()
    expect(screen.getByLabelText('APIキー')).toHaveValue(INVALID_API_KEY)

    await userEvent.click(screen.getByRole('button', { name: '設定を閉じる' }))

    expect(closeSettings).toHaveBeenCalledOnce()
    expect(screen.getByLabelText('APIキー')).toHaveValue('')
    expect(screen.queryByText(/^API キーが正しくないか/)).not.toBeInTheDocument()
  })

  it('外観を変えられなければ、理由を出して元の選択に戻す', async () => {
    open('settings', SETUP_STATUS.chatgpt, {
      changeDisplay: () => Promise.reject(new Error('保存できませんでした。')),
    })
    await userEvent.click(await screen.findByRole('button', { name: '表示' }))

    await userEvent.click(await screen.findByRole('radio', { name: 'ダーク' }))

    expect(await screen.findByText('保存できませんでした。')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'ライト' })).toBeChecked()
  })
})
