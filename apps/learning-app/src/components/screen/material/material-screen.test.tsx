import { render, screen, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { MaterialChatPanel } from './material-screen'

describe('MaterialChatPanel close button', () => {
  it('閉じるボタンはパネルを畳むアイコン（PanelRightClose）で描画され、戻る/進むに見える裸のシェブロンは使わない', () => {
    render(
      <MaterialChatPanel messages={[]} inputValue="" onInputChange={() => {}} onClose={() => {}} />
    )

    const closeButton = screen.getByRole('button', { name: 'チャットを閉じる' })
    // lucide-react は `lucide-<kebab-name>` のクラスを付与する
    expect(closeButton.querySelector('.lucide-panel-right-close')).not.toBeNull()
    expect(closeButton.querySelector('.lucide-chevron-right')).toBeNull()
  })

  it('閉じるボタンのクリックで onClose が呼ばれる', () => {
    const onClose = vi.fn()
    render(
      <MaterialChatPanel messages={[]} inputValue="" onInputChange={() => {}} onClose={onClose} />
    )

    screen.getByRole('button', { name: 'チャットを閉じる' }).click()

    expect(onClose).toHaveBeenCalledTimes(1)
  })
})

let ioCallback: IntersectionObserverCallback | null = null
const mockObserve = vi.fn()
const mockDisconnect = vi.fn()

const mockMessages = [
  { id: '1', role: 'user' as const, content: '質問' },
  { id: '2', role: 'assistant' as const, content: '回答' },
]

function getButtonVisible() {
  const btn = screen.queryByRole('button', { name: '一番下までスクロール' })
  if (!btn) return null
  return btn.getAttribute('data-visible')
}

function fireIO(isIntersecting: boolean) {
  act(() => {
    ioCallback!([{ isIntersecting } as IntersectionObserverEntry], {} as IntersectionObserver)
  })
}

describe('MaterialChatPanel scroll-to-bottom', () => {
  beforeEach(() => {
    ioCallback = null
    mockObserve.mockClear()
    mockDisconnect.mockClear()
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe = mockObserve
        disconnect = mockDisconnect
        unobserve = vi.fn()
        takeRecords = vi.fn()
        root = null
        rootMargin = ''
        thresholds = [] as number[]
        constructor(cb: IntersectionObserverCallback) {
          ioCallback = cb
        }
      }
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('メッセージがなければボタンはDOMに存在しない', () => {
    render(<MaterialChatPanel messages={[]} inputValue="" onInputChange={() => {}} />)
    expect(getButtonVisible()).toBeNull()
  })

  it('番兵が交差していない（下端から離れている）ときはボタンが表示される', () => {
    render(<MaterialChatPanel messages={mockMessages} inputValue="" onInputChange={() => {}} />)

    fireIO(false)

    expect(getButtonVisible()).toBe('true')
  })

  it('番兵が交差している（最下部にいるとき）はボタンが非表示', () => {
    render(<MaterialChatPanel messages={mockMessages} inputValue="" onInputChange={() => {}} />)

    fireIO(false)
    expect(getButtonVisible()).toBe('true')

    fireIO(true)
    expect(getButtonVisible()).toBe('false')
  })

  it('ボタンクリックで最下部へスクロールする', () => {
    render(<MaterialChatPanel messages={mockMessages} inputValue="" onInputChange={() => {}} />)

    const container = document.querySelector('[data-slot="chat-panel-messages"]')
    expect(container).not.toBeNull()
    const mockScrollTo = vi.fn()
    container!.scrollTo = mockScrollTo

    fireIO(false)
    expect(getButtonVisible()).toBe('true')

    screen.getByRole('button', { name: '一番下までスクロール' }).click()

    expect(mockScrollTo).toHaveBeenCalled()
  })
})

describe('MaterialChatPanel ローディング表示', () => {
  function getLoadingIndicator() {
    return document.querySelector('[data-slot="chat-message-loading"]')
  }

  it('送信直後（アシスタントメッセージ未着手）はローディングインジケータを表示する', () => {
    render(
      <MaterialChatPanel
        messages={[{ id: '1', role: 'user', content: '質問' }]}
        isLoading
        inputValue=""
        onInputChange={() => {}}
      />
    )

    expect(getLoadingIndicator()).not.toBeNull()
  })

  it('アシスタントメッセージのストリーミングが始まったらローディングインジケータを消し、応答表示と二重にならない', () => {
    render(
      <MaterialChatPanel
        messages={[
          { id: '1', role: 'user', content: '質問' },
          { id: '2', role: 'assistant', content: '回答が生成中...' },
        ]}
        isLoading
        inputValue=""
        onInputChange={() => {}}
      />
    )

    expect(getLoadingIndicator()).toBeNull()
  })
})
