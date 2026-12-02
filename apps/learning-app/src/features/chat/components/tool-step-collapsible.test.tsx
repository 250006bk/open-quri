import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PlatformProvider } from '@/lib/platform'
import type { ToolStep } from '../stores/chatStore'
import { ToolStepCollapsible } from './tool-step-collapsible'

const DECK_ID = '11111111-1111-1111-1111-111111111111'
const ARTIFACT_ID = '22222222-2222-2222-2222-222222222222'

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

function htmlStep(overrides: Partial<ToolStep> = {}): ToolStep {
  return {
    toolCallId: 'call-2',
    toolName: 'write_html_artifact',
    status: 'completed',
    output: {
      result: JSON.stringify({
        artifact_id: ARTIFACT_ID,
        kind: 'html',
        title: '二分探索',
        checkpoint: 1,
        content_hash: 'abc',
        lines: 40,
        reported: true,
        problems: [],
      }),
    },
    ...overrides,
  }
}

describe('ToolStepCollapsible の HTML の教材の道具', () => {
  it('HTML の教材を作り終えたら、何をしたかを出し、開くボタンでその教材を開く', async () => {
    const openHtmlArtifact = vi.fn()
    const openSlideDeck = vi.fn()
    render(
      <PlatformProvider value={{ openHtmlArtifact, openSlideDeck }}>
        <ToolStepCollapsible step={htmlStep()} />
      </PlatformProvider>
    )

    expect(screen.getByText('HTML の教材を作りました')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'スライドを開く' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'HTML の教材を開く' }))
    expect(openHtmlArtifact).toHaveBeenCalledWith(ARTIFACT_ID)
    expect(openSlideDeck).not.toHaveBeenCalled()
  })

  it('直す・戻す道具も、何をしたかを出す', () => {
    render(
      <PlatformProvider value={{ openHtmlArtifact: vi.fn() }}>
        <ToolStepCollapsible
          step={htmlStep({ toolCallId: 'a', toolName: 'rewrite_html_artifact' })}
        />
        <ToolStepCollapsible
          step={htmlStep({ toolCallId: 'b', toolName: 'edit_html_artifact', status: 'running' })}
        />
        <ToolStepCollapsible
          step={htmlStep({ toolCallId: 'c', toolName: 'restore_html_artifact_checkpoint' })}
        />
      </PlatformProvider>
    )

    expect(screen.getByText('HTML の教材を直しました')).toBeInTheDocument()
    expect(screen.getByText('HTML の教材を直しています...')).toBeInTheDocument()
    expect(screen.getByText('HTML の教材を前の状態に戻しました')).toBeInTheDocument()
  })

  it('断られたとき（結果が JSON でない）や HTML の教材を開けない場所では、開くボタンを出さない', () => {
    render(
      <>
        <PlatformProvider value={{ openHtmlArtifact: vi.fn() }}>
          <ToolStepCollapsible
            step={htmlStep({
              toolCallId: 'a',
              toolName: 'edit_html_artifact',
              output: { result: '変更していません: その教材は見つかりません。' },
            })}
          />
        </PlatformProvider>
        <PlatformProvider value={{ openSlideDeck: vi.fn() }}>
          <ToolStepCollapsible step={htmlStep({ toolCallId: 'b' })} />
        </PlatformProvider>
      </>
    )

    expect(screen.queryByRole('button', { name: 'HTML の教材を開く' })).not.toBeInTheDocument()
  })
})
