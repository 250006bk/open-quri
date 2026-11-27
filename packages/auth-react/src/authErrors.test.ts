import { AuthError, LoginRequiredError } from './auth'
import { toAuthError } from './authErrors'

/** 認可サーバーが返す OAuth のエラー応答（SDK は error プロパティにコードを載せる） */
function oauthError(code: string) {
  return Object.assign(new Error(`${code} returned`), { error: code })
}

function namedError(name: string, message: string) {
  return Object.assign(new Error(message), { name })
}

describe('toAuthError', () => {
  it.each(['login_required', 'consent_required', 'interaction_required', 'invalid_grant'])(
    '認可サーバーが %s を返したら、そのコードを持つ LoginRequiredError にする',
    (code) => {
      const error = toAuthError(oauthError(code))

      expect(error).toBeInstanceOf(LoginRequiredError)
      expect(error).toMatchObject({ code, message: `${code} returned` })
    }
  )

  // jsdom の DOMException は Error を継承しないので、ブラウザと同じ名前を持つ Error で表す
  it.each([
    ['fetch の失敗', new TypeError('Failed to fetch')],
    ['oidc-client-ts の時間切れ', namedError('ErrorTimeout', 'Network timed out')],
    ['中断', namedError('AbortError', 'aborted')],
    ['時間切れ', namedError('TimeoutError', 'timed out')],
  ])('通信の失敗（%s）は、ログインし直しにせず network_error にする', (_, failure) => {
    const error = toAuthError(failure)

    expect(error).not.toBeInstanceOf(LoginRequiredError)
    expect(error).toMatchObject({ code: 'network_error' })
  })

  it('ログインし直しを意味しない OAuth のエラーは、そのコードを持つ AuthError にする', () => {
    const error = toAuthError(oauthError('server_error'))

    expect(error).toBeInstanceOf(AuthError)
    expect(error).not.toBeInstanceOf(LoginRequiredError)
    expect(error).toMatchObject({ code: 'server_error' })
  })

  it('OAuth のコードも通信の失敗でもない失敗は、unknown にする', () => {
    expect(toAuthError(new Error('something broke'))).toMatchObject({
      code: 'unknown',
      message: 'something broke',
    })
    expect(toAuthError('boom')).toMatchObject({ code: 'unknown', message: 'boom' })
  })

  it('AuthError はそのまま返す', () => {
    const original = new AuthError('logged_out', 'Logged out')

    expect(toAuthError(original)).toBe(original)
  })
})
