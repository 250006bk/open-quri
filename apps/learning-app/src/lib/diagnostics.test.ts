import { describe, it, expect } from 'vitest'
import { formatErrorDiagnostic } from './diagnostics'

describe('formatErrorDiagnostic', () => {
  it('API エラー応答は `api <status>: <detail>` に整形する', () => {
    expect(formatErrorDiagnostic({ status: 500, detail: 'Internal Server Error' })).toBe(
      'api 500: Internal Server Error'
    )
  })

  it('Auth0 エラーは `auth <code>: <description>` に整形する', () => {
    expect(
      formatErrorDiagnostic({ error: 'consent_required', error_description: 'Consent required' })
    ).toBe('auth consent_required: Consent required')
  })

  it('description が無い Auth0 エラーは `auth <code>` に整形する', () => {
    expect(formatErrorDiagnostic({ error: 'login_required' })).toBe('auth login_required')
  })

  it('ネットワーク等の Error は `<name>: <message>` に整形する', () => {
    expect(formatErrorDiagnostic(new TypeError('Failed to fetch'))).toBe(
      'TypeError: Failed to fetch'
    )
  })

  it('未知の値は文字列化する', () => {
    expect(formatErrorDiagnostic('boom')).toBe('boom')
  })
})
