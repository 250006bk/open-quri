import { useEffect } from 'react'
import { act, render, screen } from '@testing-library/react'
import { User } from 'oidc-client-ts'
import { useAuth, type Auth } from './auth'
import { OidcAuthProvider } from './OidcAuthProvider'

// 本物の oidc-client-ts で、取り消しの応答が遅れて届いてもログアウトしたセッションが戻らないことを確かめる

const AUTHORITY = 'https://example.authkit.app'
const CLIENT_ID = 'client_01QURI'
const USER_STORE_KEY = `oidc.user:${AUTHORITY}:${CLIENT_ID}`
const REVOCATION_ENDPOINT = `${AUTHORITY}/oauth2/revoke`

let auth: Auth

function Probe() {
  const value = useAuth()
  useEffect(() => {
    auth = value
  })
  return <p>{value.status}</p>
}

/** 取り消しの応答を、テストが決めたときに返す */
function deferredResponse() {
  let resolve!: (response: Response) => void
  const promise = new Promise<Response>((r) => {
    resolve = r
  })
  return { promise, resolve }
}

const assign = vi.fn()

beforeEach(() => {
  window.sessionStorage.clear()
  window.localStorage.clear()
  const realLocation = window.location
  vi.stubGlobal('location', {
    get href() {
      return realLocation.href
    },
    get origin() {
      return realLocation.origin
    },
    get pathname() {
      return realLocation.pathname
    },
    get search() {
      return realLocation.search
    },
    assign,
  })
  const now = Math.floor(Date.now() / 1000)
  window.sessionStorage.setItem(
    USER_STORE_KEY,
    new User({
      access_token: 'access-1',
      refresh_token: 'refresh-1',
      token_type: 'Bearer',
      scope: 'openid profile email offline_access',
      profile: { sub: 'user_01', iss: AUTHORITY, aud: CLIENT_ID, exp: now + 3600, iat: now },
      expires_at: now + 3600,
    }).toStorageString()
  )
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('取り消しの応答が時間切れのあとに届いても、ログアウトしたセッションは戻らない', async () => {
  const revocation = deferredResponse()
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) => {
      const url = String(input)
      if (url === REVOCATION_ENDPOINT) return revocation.promise
      return Promise.resolve(
        new Response(
          JSON.stringify({
            issuer: AUTHORITY,
            authorization_endpoint: `${AUTHORITY}/oauth2/authorize`,
            token_endpoint: `${AUTHORITY}/oauth2/token`,
            revocation_endpoint: REVOCATION_ENDPOINT,
            jwks_uri: `${AUTHORITY}/oauth2/jwks`,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
    })
  )
  render(
    <OidcAuthProvider
      authority={AUTHORITY}
      clientId={CLIENT_ID}
      redirectUri="https://app.example.com"
      onLoginComplete={vi.fn()}
    >
      <Probe />
    </OidcAuthProvider>
  )
  await screen.findByText('authenticated')
  vi.useFakeTimers({ toFake: ['setTimeout'] })

  const loggingOut = auth.logout()
  await act(() => vi.advanceTimersByTimeAsync(3000))
  await loggingOut
  expect(assign).toHaveBeenCalledWith(window.location.origin)

  // 遷移が終わる前に、取り消しの成功応答が遅れて届く
  vi.useRealTimers()
  revocation.resolve(new Response(null, { status: 200 }))
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)))

  expect(window.sessionStorage.getItem(USER_STORE_KEY)).toBeNull()
})
