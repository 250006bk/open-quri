import { describe, it, expect } from 'vitest'
import jaMessages from '@/i18n/locales/ja.json'
import enMessages from '@/i18n/locales/en.json'

/**
 * §事前合意 1 で定義した namespace prefix 規約。新規 key 追加時に以下 prefix の
 * いずれかに属さないものは reject する。
 *
 * Story 1 で導入された 17 キーは prefix なし (`settings_dialog_title`,
 * `language_label`, `save_success_toast`, `saving_indicator`, `error_*`,
 * `close_button`) と prefix 持ち (`settings_*` / `language_*`) が混在するため、
 * Story 1 既存 key は LEGACY_KEYS で明示許可する (= broad rewrite を避ける YAGNI)。
 */
const ALLOWED_PREFIXES = [
  'common_',
  'nav_',
  'home_',
  'course_',
  'lecture_',
  'material_',
  'chat_',
  'changelog_',
  'prompt_input_',
  'citation_',
  'quiz_start_',
  'quiz_answer_',
  'quiz_result_',
  'quiz_error_',
  'quiz_abort_',
  'quiz_progress_',
  'quiz_submit_',
  'quiz_timer_',
  'errors_',
  'settings_',
  'language_',
  'date_',
  'auth_',
  'recommended_',
] as const

/**
 * Story 1 で確定済の prefix 持たない既存キー。本 Story では rewrite せず継承する。
 */
const LEGACY_KEYS = new Set<string>([
  'save_success_toast',
  'saving_indicator',
  'error_unsupported_locale',
  'error_server_title',
  'error_server_description',
  'error_generic_title',
  'error_generic_description',
  'error_load_title',
  'error_load_description',
  'error_load_retry',
  'close_button',
])

const SCHEMA_KEY = '$schema'

function isMeaningfulKey(key: string): boolean {
  return key !== SCHEMA_KEY
}

function isLegacyOrPrefixed(key: string): boolean {
  if (LEGACY_KEYS.has(key)) return true
  return ALLOWED_PREFIXES.some((p) => key.startsWith(p))
}

describe('messages key consistency', () => {
  it('ja.json の全 key が namespace prefix 規約 (もしくは Legacy) に準拠する', () => {
    const violations: string[] = []
    for (const key of Object.keys(jaMessages)) {
      if (!isMeaningfulKey(key)) continue
      if (!isLegacyOrPrefixed(key)) violations.push(key)
    }
    expect(violations).toEqual([])
  })

  it('en.json は ja.json に存在しない key を持たない (片側 assert)', () => {
    const jaKeys = new Set(Object.keys(jaMessages).filter(isMeaningfulKey))
    const orphanInEn: string[] = []
    for (const key of Object.keys(enMessages)) {
      if (!isMeaningfulKey(key)) continue
      if (!jaKeys.has(key)) orphanInEn.push(key)
    }
    expect(orphanInEn).toEqual([])
  })

  it('key 名は辞書の命名規則 (^[a-z][a-zA-Z0-9_]*$) に従う', () => {
    const re = /^[a-z][a-zA-Z0-9_]*$/
    const violations: string[] = []
    for (const key of Object.keys(jaMessages)) {
      if (!isMeaningfulKey(key)) continue
      if (!re.test(key)) violations.push(key)
    }
    expect(violations).toEqual([])
  })
})
