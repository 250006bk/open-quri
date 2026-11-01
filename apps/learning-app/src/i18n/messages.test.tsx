import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { applyLocale } from '@/lib/i18n'
import { useTranslation } from '@/i18n/messages'

/**
 * locale に束縛された翻訳関数が React の locale 購読で更新されることを確認する。
 */
function ProbeChild() {
  const t = useTranslation()
  return <div data-testid="probe">{t('home_greeting')}</div>
}

// マスタ外のため辞書を置けない = 辞書の無い言語の代表
const NO_DICTIONARY_LOCALE = 'zz'

describe('useTranslation — 現在 locale の文字列を返す', () => {
  beforeEach(() => {
    applyLocale('ja')
  })

  it('locale=ja で render すると日本語文言が返る', () => {
    render(<ProbeChild />)
    expect(screen.getByTestId('probe').textContent).toBe('何について学びますか？')
  })

  it('locale=en で render すると英語文言が返る', () => {
    applyLocale('en')
    render(<ProbeChild />)
    expect(screen.getByTestId('probe').textContent).toBe('What would you like to learn?')
  })

  it('locale 切替で同じ component の表示を更新する', () => {
    const { rerender } = render(<ProbeChild />)
    expect(screen.getByTestId('probe').textContent).toBe('何について学びますか？')

    applyLocale('en')
    rerender(<ProbeChild />)

    expect(screen.getByTestId('probe').textContent).toBe('What would you like to learn?')
  })

  it('辞書が無い言語 では en 辞書の文言にフォールバックする', () => {
    applyLocale(NO_DICTIONARY_LOCALE)
    render(<ProbeChild />)
    expect(screen.getByTestId('probe').textContent).toBe('What would you like to learn?')
  })
})
