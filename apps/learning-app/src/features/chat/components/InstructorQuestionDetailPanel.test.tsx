import { useRef, useState } from 'react'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import userEvent from '@testing-library/user-event'
import { LocaleProvider } from '@/app/LocaleProvider'
import { useLocaleStore } from '@/stores/localeStore'
import { stubMatchMedia } from '@/test/matchMedia'
import {
  InstructorQuestionDetailPanel,
  type InstructorQuestionDetailItem,
} from './InstructorQuestionDetailPanel'

const detail: InstructorQuestionDetailItem = {
  id: 'iq-1',
  status: 'answered',
  scopeLabel: 'ML 101',
  question: '講師への質問',
  answer: '講師の回答',
}

/** インライン側パネルは aside、overlay は Radix Dialog（role=dialog）で描画される */
function findInlinePanel() {
  return document.querySelector('aside')
}

function FocusRestoreHarness() {
  const [open, setOpen] = useState(false)
  const restoreFocusRef = useRef<HTMLButtonElement>(null)

  return (
    <>
      <button ref={restoreFocusRef} type="button">
        復帰先
      </button>
      <button type="button" onClick={() => setOpen(true)}>
        詳細を開く
      </button>
      <InstructorQuestionDetailPanel
        open={open}
        onOpenChange={setOpen}
        detail={detail}
        forceOverlay
        restoreFocusRef={restoreFocusRef}
      />
    </>
  )
}

describe('InstructorQuestionDetailPanel', () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
  })

  it('デスクトップ幅では既定でインライン側パネルとして並ぶ', () => {
    stubMatchMedia(true)
    render(<InstructorQuestionDetailPanel open onOpenChange={() => {}} detail={detail} />)

    expect(findInlinePanel()).not.toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('forceOverlay を指定するとデスクトップ幅でも overlay で開く', () => {
    stubMatchMedia(true)
    render(
      <InstructorQuestionDetailPanel open onOpenChange={() => {}} detail={detail} forceOverlay />
    )

    // 幅を占有する側パネルを出さない＝狭いサイドバー内でチャット本体を潰さない
    expect(findInlinePanel()).toBeNull()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('講師の回答')).toBeInTheDocument()
  })

  it('モバイル幅では既定で overlay で開く', () => {
    stubMatchMedia(false)
    render(<InstructorQuestionDetailPanel open onOpenChange={() => {}} detail={detail} />)

    expect(findInlinePanel()).toBeNull()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('forceOverlay かつ閉じているときは何も描画しない', () => {
    stubMatchMedia(true)
    render(
      <InstructorQuestionDetailPanel
        open={false}
        onOpenChange={() => {}}
        detail={detail}
        forceOverlay
      />
    )

    expect(findInlinePanel()).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('overlay を閉じた後、指定された操作元へフォーカスを戻す', async () => {
    stubMatchMedia(false)
    const user = userEvent.setup()
    render(<FocusRestoreHarness />)

    const restoreTarget = screen.getByRole('button', { name: '復帰先' })
    await user.click(screen.getByRole('button', { name: '詳細を開く' }))
    const dialog = await screen.findByRole('dialog')

    await user.click(within(dialog).getByRole('button'))

    await waitFor(() => expect(restoreTarget).toHaveFocus())
  })
})

describe('InstructorQuestionDetailPanel のスコープ名の言語', () => {
  afterEach(() => {
    act(() => useLocaleStore.setState({ locale: 'ja' }))
    document.documentElement.lang = ''
    document.documentElement.dir = ''
  })

  function renderWithUiLocale(uiLocale: string, scopeLabel: string, scopeLabelLocale: string) {
    stubMatchMedia(true)
    act(() => useLocaleStore.setState({ locale: uiLocale }))
    render(
      <LocaleProvider>
        <InstructorQuestionDetailPanel
          open
          onOpenChange={() => {}}
          detail={{ ...detail, scopeLabel, scopeLabelLocale }}
        />
      </LocaleProvider>
    )
    return screen.getByText(scopeLabel)
  }

  it('英語 UI でもアラビア語のスコープ名を ar / RTL で表示する', () => {
    const label = renderWithUiLocale('en', '2026: أساسيات النماذج اللغوية', 'ar')

    expect(document.documentElement.dir).toBe('ltr')
    expect(label).toHaveAttribute('lang', 'ar')
    expect(label).toHaveAttribute('dir', 'rtl')
  })

  it('アラビア語 UI で英語へフォールバックしたスコープ名を en / LTR で表示する', () => {
    const label = renderWithUiLocale('ar', 'Intro to LLMs', 'en')

    expect(document.documentElement.dir).toBe('rtl')
    expect(label).toHaveAttribute('lang', 'en')
    expect(label).toHaveAttribute('dir', 'ltr')
  })
})
