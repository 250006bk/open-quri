import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import ErrorDiagnostic from './ErrorDiagnostic'

describe('ErrorDiagnostic', () => {
  it('errorDetail が null のときは何も表示しない', () => {
    const { container } = render(<ErrorDiagnostic errorDetail={null} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('診断コードを表示する', () => {
    render(<ErrorDiagnostic errorDetail="TypeError: Failed to fetch" />)
    expect(screen.getByTestId('error-diagnostic-detail')).toHaveTextContent(
      'TypeError: Failed to fetch'
    )
  })

  it('コピーボタンで診断コードを含むテキストをクリップボードに書き込む', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { clipboard: { writeText } })

    render(<ErrorDiagnostic errorDetail="TypeError: Failed to fetch" />)
    fireEvent.click(screen.getByText('エラー情報をコピー'))

    expect(writeText).toHaveBeenCalledTimes(1)
    expect(writeText.mock.calls[0][0]).toContain('code: TypeError: Failed to fetch')
    await waitFor(() => {
      expect(screen.getByText('コピーしました')).toBeInTheDocument()
    })
  })
})
