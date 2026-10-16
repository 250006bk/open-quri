import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { applyLocale } from '@/lib/i18n'
import { t } from '@/i18n/messages'

/**
 * `messages.t()` が現在の locale 設定を反映した文字列を返すことを確認する。
 * React component から `t('foo_bar')` を直接呼んだとき、render 時点での
 * `useLocaleStore` の値が反映される基本性質を assert する。
 *
 * AppShell の `<div key={locale}>` による subtree remount 自体は React 標準の
 * 仕様 (key 変更時の unmount/mount) に委ねており、ここでは検証対象外。実 UI が
 * locale 切替で翻訳されるかは各画面 test (chat-screen.test.tsx 等) がカバーする。
 */
function ProbeChild() {
  return <div data-testid="probe">{t('home_greeting')}</div>
}

// マスタ外のため辞書を置けない = 辞書の無い言語の代表
const NO_DICTIONARY_LOCALE = 'zz'

describe('messages.t() — 現在 locale の文字列を返す', () => {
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

  it('辞書が無い言語 では en 辞書の文言にフォールバックする', () => {
    applyLocale(NO_DICTIONARY_LOCALE)
    render(<ProbeChild />)
    expect(screen.getByTestId('probe').textContent).toBe('What would you like to learn?')
  })
})
