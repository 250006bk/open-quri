import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { StreamingStatus } from './streaming-status'

describe('StreamingStatus', () => {
  it('phase が reasoning のとき「考え中...」を表示する', () => {
    render(<StreamingStatus phase="reasoning" />)
    expect(screen.getByText('考え中...')).toBeInTheDocument()
  })

  it('phase が null のとき（次のイベント待ち）も「考え中...」を表示する', () => {
    // ツール実行完了〜次のイベント（次のツール呼び出し or 最初のテキストトークン）到着までの
    // 間、進行中表示が途切れないようにするためのフォールバック。
    render(<StreamingStatus phase={null} />)
    expect(screen.getByText('考え中...')).toBeInTheDocument()
  })

  it('phase が tool のとき何も表示しない（ToolStepCollapsible の running 表示が担うため）', () => {
    render(<StreamingStatus phase="tool" />)
    expect(screen.queryByText('考え中...')).not.toBeInTheDocument()
  })

  it('phase が figure のとき「考え中...」ではなく「図を検証中...」を表示する（図を見直し終えるまで本文が止まるため）', () => {
    render(<StreamingStatus phase="figure" />)
    expect(screen.getByText('図を検証中...')).toBeInTheDocument()
    expect(screen.queryByText('考え中...')).not.toBeInTheDocument()
  })

  it('phase が generating のとき何も表示しない（応答本文のストリーミング自体が進行を示すため）', () => {
    render(<StreamingStatus phase="generating" />)
    expect(screen.queryByText('考え中...')).not.toBeInTheDocument()
  })
})
