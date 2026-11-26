import { describe, it, expect } from 'vitest'
import { AuthError } from '@quri/auth-react'
import { formatErrorDiagnostic } from './diagnostics'

describe('formatErrorDiagnostic', () => {
  it('API エラー応答は `api <status>: <detail>` に整形する', () => {
    expect(formatErrorDiagnostic({ status: 500, detail: 'Internal Server Error' })).toBe(
      'api 500: Internal Server Error'
    )
  })

  it('ログインの失敗（AuthError）は `auth <code>: <message>` に整形する', () => {
    expect(formatErrorDiagnostic(new AuthError('consent_required', 'Consent required'))).toBe(
      'auth consent_required: Consent required'
    )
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
