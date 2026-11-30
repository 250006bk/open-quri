import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PlatformProvider } from '@/lib/platform'
import type { ToolStep } from '../stores/chatStore'
import { ToolStepCollapsible } from './tool-step-collapsible'

const DECK_ID = '11111111-1111-1111-1111-111111111111'

function slideStep(overrides: Partial<ToolStep> = {}): ToolStep {
  return {
    toolCallId: 'call-1',
    toolName: 'write_slides',
    status: 'completed',
    output: {
      result: JSON.stringify({ deck_id: DECK_ID, title: '第1週', version: 1, problems: [] }),
    },
    ...overrides,
  }
}

describe('ToolStepCollapsible のスライドの道具', () => {
  it('スライドを書き終えたら、何をしたかを出し、開くボタンでそのスライドを開く', async () => {
    const openSlideDeck = vi.fn()
    render(
      <PlatformProvider value={{ openSlideDeck }}>
        <ToolStepCollapsible step={slideStep()} />
      </PlatformProvider>
    )

    expect(screen.getByText('スライドを書きました')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'スライドを開く' }))
    expect(openSlideDeck).toHaveBeenCalledWith(DECK_ID)
  })

  it('スライドを開けない場所（Web 版）では、開くボタンを出さない', () => {
    render(<ToolStepCollapsible step={slideStep()} />)

    expect(screen.queryByRole('button', { name: 'スライドを開く' })).not.toBeInTheDocument()
  })

  it('書いている途中や、スライドが見つからなかったときは、開くボタンを出さない', () => {
    const openSlideDeck = vi.fn()
    render(
      <PlatformProvider value={{ openSlideDeck }}>
        <ToolStepCollapsible
          step={slideStep({ toolCallId: 'a', status: 'running', output: undefined })}
        />
        <ToolStepCollapsible
          step={slideStep({
            toolCallId: 'b',
            toolName: 'edit_slides',
            output: { result: '変更していません: そのスライドは見つかりません。' },
          })}
        />
      </PlatformProvider>
    )

    expect(screen.getByText('スライドを書いています...')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'スライドを開く' })).not.toBeInTheDocument()
  })

  it('スライドの道具でなければ、結果に ID があっても開くボタンを出さない', () => {
    render(
      <PlatformProvider value={{ openSlideDeck: vi.fn() }}>
        <ToolStepCollapsible step={slideStep({ toolName: 'search_materials' })} />
      </PlatformProvider>
    )

    expect(screen.queryByRole('button', { name: 'スライドを開く' })).not.toBeInTheDocument()
  })
})
