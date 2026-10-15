import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { applyLocale } from '@/lib/i18n'
import { t } from '@/i18n/messages'

/**
 * AC「未翻訳バッジ・空白・key 文字列が露出しない」を担保する。
 *
 * ja / en のキー揃えは `as const satisfies Record<UiLocale, MessageDict>` で
 * 型レベルに強制されているため、欠落キー時の fallback ロジックは存在しない
 * (片側欠落は型エラーで CI が落ちる)。本テストは locale 切替時に t() が
 * 翻訳済み文字列を返し、raw key 名 / undefined / 空文字列が DOM に漏れない
 * happy path 検査。
 */
describe('i18n rendering — raw key / undefined / 空文字を露出しない', () => {
  beforeEach(() => {
    applyLocale('en')
  })
  afterEach(() => {
    applyLocale('ja')
  })

  it('locale=en で home_greeting は raw key を返さず、英語訳を返す', () => {
    render(<p data-testid="probe">{t('home_greeting')}</p>)
    const text = screen.getByTestId('probe').textContent ?? ''
    // 主要 assert: raw key 文字列が露出していない
    expect(text).not.toContain('home_greeting')
    // 副次 assert: 空文字列ではない (translation の存在を確認)
    expect(text.length).toBeGreaterThan(0)
    // en 訳が出る (実辞書は en 完備)
    expect(text).toBe('What would you like to learn?')
  })

  it('locale=en で errors_app_title が翻訳を返し、raw key / undefined を露出しない', () => {
    applyLocale('en')
    render(<p data-testid="probe">{t('errors_app_title')}</p>)
    const text = screen.getByTestId('probe').textContent ?? ''
    expect(text).not.toContain('errors_app_title')
    expect(text).not.toMatch(/^undefined$/)
    expect(text.length).toBeGreaterThan(0)
  })
})
