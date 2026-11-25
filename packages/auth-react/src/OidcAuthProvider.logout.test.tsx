import { useEffect } from 'react'
import { act, render, screen } from '@testing-library/react'
import { User } from 'oidc-client-ts'
import { LoginRequiredError, useAuth, type Auth } from './auth'
import { OidcAuthProvider } from './OidcAuthProvider'

// 本物の oidc-client-ts で、ログアウトと並んで動く取り直し・取り消しがどの順に応答しても、ログアウトしきることを確かめる

const AUTHORITY = 'https://example.authkit.app'
const CLIENT_ID = 'client_01QURI'
const USER_STORE_KEY = `oidc.user:${AUTHORITY}:${CLIENT_ID}`
const TOKEN_ENDPOINT = `${AUTHORITY}/oauth2/token`
const REVOCATION_ENDPOINT = `${AUTHORITY}/oauth2/revoke`

let auth: Auth

function Probe() {
  const value = useAuth()
  useEffect(() => {
    auth = value
  })
  return <p>{value.status}</p>
}

/** 応答を、テストが決めたときに返す */
function deferredResponse() {
  let resolve!: (response: Response) => void
  const promise = new Promise<Response>((r) => {
    resolve = r
  })
  return { promise, resolve }
}

function jsonResponse(body: object, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

/** 認可サーバーの代わり。discovery にはすぐ答え、トークンと取り消しはテストが決めたときに答える */
function stubAuthServer(responses: { token?: Promise<Response>; revocation: Promise<Response> }) {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) => {
      const url = String(input)
      if (url === TOKEN_ENDPOINT && responses.token) return responses.token
      if (url === REVOCATION_ENDPOINT) return responses.revocation
      return Promise.resolve(
        jsonResponse({
          issuer: AUTHORITY,
          authorization_endpoint: `${AUTHORITY}/oauth2/authorize`,
          token_endpoint: TOKEN_ENDPOINT,
          revocation_endpoint: REVOCATION_ENDPOINT,
          jwks_uri: `${AUTHORITY}/oauth2/jwks`,
        })
      )
    })
  )
}

/** 1 つのページ（ドキュメント）を開く。移動を模すときは unmount してから次を開く */
function renderPage() {
  return render(
    <OidcAuthProvider
      authority={AUTHORITY}
      clientId={CLIENT_ID}
      redirectUri="https://app.example.com"
      onLoginComplete={vi.fn()}
    >
      <Probe />
    </OidcAuthProvider>
  )
}

async function openPage(expectedStatus: string) {
  const page = renderPage()
  await screen.findByText(expectedStatus)
  return page
}

/** 期限が近づいたことにして、API の呼び出しが取り直しを始めるまで進める（async から Promise をそのまま返すと完了まで待つので包む） */
async function startRefresh(): Promise<{ calling: Promise<unknown> }> {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(Date.now() + 3590 * 1000)
  // 呼び出し側（learning-app の createAuthFetch）と同じく、ログインし直しが必要ならログインを始める
  const calling = auth.getAccessToken().catch(async (error: unknown) => {
    if (error instanceof LoginRequiredError) await auth.login()
  })
  await vi.waitFor(() =>
    expect(vi.mocked(fetch).mock.calls.map(([input]) => String(input))).toContain(TOKEN_ENDPOINT)
  )
  return { calling }
}

function revokedTokens(): (string | null)[] {
  return vi
    .mocked(fetch)
    .mock.calls.filter(([input]) => String(input) === REVOCATION_ENDPOINT)
    .map(([, init]) => new URLSearchParams(String(init?.body)).get('token'))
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

it('ログアウトを押したページは取り消しを待たずにトップへ移り、ログアウト中に取り直しが失敗してもログインを始めない', async () => {
  const token = deferredResponse()
  stubAuthServer({ token: token.promise, revocation: new Promise(() => {}) })
  await openPage('authenticated')
  const { calling } = await startRefresh()

  await act(() => auth.logout())
  await act(async () => {
    token.resolve(jsonResponse({ error: 'invalid_grant' }, 400))
    await calling
  })

  expect(assign.mock.calls).toEqual([[window.location.origin]])
  expect(revokedTokens()).toEqual([])
})

it('古いページで遅れて保存された取り直しのセッションも、移った先のページが消して取り消す', async () => {
  const token = deferredResponse()
  stubAuthServer({ token: token.promise, revocation: Promise.resolve(new Response(null)) })
  const oldPage = await openPage('authenticated')
  const { calling } = await startRefresh()
  await act(() => auth.logout())
  // 移動が終わる前に、古いページで取り直しが成功して保存される
  await act(async () => {
    token.resolve(
      jsonResponse({
        access_token: 'access-2',
        refresh_token: 'refresh-2',
        token_type: 'Bearer',
        expires_in: 3600,
      })
    )
    await calling
  })
  vi.useRealTimers()
  oldPage.unmount()

  await openPage('unauthenticated')

  expect(window.sessionStorage.getItem(USER_STORE_KEY)).toBeNull()
  expect(revokedTokens()).toEqual(['refresh-2'])
})

it('移った先のページで、取り消しの応答が時間切れのあとに届いてもセッションは戻らない', async () => {
  const revocation = deferredResponse()
  stubAuthServer({ revocation: revocation.promise })
  const oldPage = await openPage('authenticated')
  await act(() => auth.logout())
  oldPage.unmount()
  vi.useFakeTimers({ toFake: ['setTimeout'] })

  renderPage()
  await act(() => vi.advanceTimersByTimeAsync(3000))
  vi.useRealTimers()
  expect(await screen.findByText('unauthenticated')).toBeInTheDocument()

  revocation.resolve(new Response(null, { status: 200 }))
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)))

  expect(window.sessionStorage.getItem(USER_STORE_KEY)).toBeNull()
  expect(revokedTokens()).toEqual(['refresh-1'])
})
