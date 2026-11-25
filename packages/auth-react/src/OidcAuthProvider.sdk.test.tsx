import { useEffect } from 'react'
import { act, render, screen } from '@testing-library/react'
import { User } from 'oidc-client-ts'
import { AuthError, LoginRequiredError, useAuth, type Auth } from './auth'
import { OidcAuthProvider } from './OidcAuthProvider'

// 本物の oidc-client-ts で、取り直し・取り消し・ログイン開始の通信がどの順・どの結果で応答しても、正しく振る舞うことを確かめる

const AUTHORITY = 'https://example.authkit.app'
const CLIENT_ID = 'client_01QURI'
const USER_STORE_KEY = `oidc.user:${AUTHORITY}:${CLIENT_ID}`
const DISCOVERY_ENDPOINT = `${AUTHORITY}/.well-known/openid-configuration`
const AUTHORIZATION_ENDPOINT = `${AUTHORITY}/oauth2/authorize`
const TOKEN_ENDPOINT = `${AUTHORITY}/oauth2/token`
const REVOCATION_ENDPOINT = `${AUTHORITY}/oauth2/revoke`
const PROMPT_LOGIN_KEY = 'quri.auth.prompt-login'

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

const NEVER: Promise<Response> = new Promise(() => {})

function jsonResponse(body: object, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

type Route = () => Promise<Response>

/** 認可サーバーの代わり。既定では discovery にすぐ答える。中断の合図（時間切れ）が来たら、応答を待たずに失敗させる */
function stubAuthServer(routes: { discovery?: Route; token?: Route; revocation?: Route }) {
  const discovery: Route =
    routes.discovery ??
    (() =>
      Promise.resolve(
        jsonResponse({
          issuer: AUTHORITY,
          authorization_endpoint: AUTHORIZATION_ENDPOINT,
          token_endpoint: TOKEN_ENDPOINT,
          revocation_endpoint: REVOCATION_ENDPOINT,
          jwks_uri: `${AUTHORITY}/oauth2/jwks`,
        })
      ))
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const route =
        url === DISCOVERY_ENDPOINT
          ? discovery
          : url === TOKEN_ENDPOINT
            ? routes.token
            : url === REVOCATION_ENDPOINT
              ? routes.revocation
              : undefined
      if (!route) return Promise.reject(new TypeError(`unexpected request: ${url}`))
      return new Promise<Response>((resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal?.reason))
        route().then(resolve, reject)
      })
    })
  )
}

function requestCount(url: string): number {
  return vi.mocked(fetch).mock.calls.filter(([input]) => String(input) === url).length
}

/** 保存済みのセッションを置く。refreshToken が null なら更新用トークンの無いセッション */
function storeSession({
  refreshToken = 'refresh-1',
  expiresInSeconds = 3600,
}: { refreshToken?: string | null; expiresInSeconds?: number } = {}) {
  const now = Math.floor(Date.now() / 1000)
  window.sessionStorage.setItem(
    USER_STORE_KEY,
    new User({
      access_token: 'access-1',
      refresh_token: refreshToken ?? undefined,
      token_type: 'Bearer',
      scope: 'openid profile email offline_access',
      profile: { sub: 'user_01', iss: AUTHORITY, aud: CLIENT_ID, exp: now + 3600, iat: now },
      expires_at: now + expiresInSeconds,
    }).toStorageString()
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

type Outcome = { token: string } | { error: unknown }

/** 呼び出し側（learning-app の createAuthFetch）と同じく、トークンを取り、ログインし直しが必要ならログインを始める */
function callApi(): Promise<Outcome> {
  return auth.getAccessToken().then(
    (token) => ({ token }),
    async (error: unknown) => {
      if (error instanceof LoginRequiredError) await auth.login()
      return { error }
    }
  )
}

/** 期限が近づいたことにして、API の呼び出しが取り直しを始めるまで進める（async から Promise をそのまま返すと完了まで待つので包む） */
async function startRefresh(
  toFake: ('Date' | 'setTimeout' | 'clearTimeout')[] = ['Date']
): Promise<{ calling: Promise<Outcome> }> {
  vi.useFakeTimers({ toFake })
  vi.setSystemTime(Date.now() + 3590 * 1000)
  const calling = callApi()
  await vi.waitFor(() => expect(requestCount(TOKEN_ENDPOINT)).toBe(1))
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
  assign.mockClear()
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
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('ログアウト', () => {
  it('ログアウトを押したページは取り消しを待たずにトップへ移り、ログアウト中に取り直しが失敗してもログインを始めない', async () => {
    const token = deferredResponse()
    stubAuthServer({ token: () => token.promise, revocation: () => NEVER })
    storeSession()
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

  it('ログアウト中に取り直しが成功しても、そのトークンを返さず、移った先のページで消して取り消す', async () => {
    const token = deferredResponse()
    stubAuthServer({
      token: () => token.promise,
      revocation: () => Promise.resolve(new Response(null)),
    })
    storeSession()
    const oldPage = await openPage('authenticated')
    const { calling } = await startRefresh()
    await act(() => auth.logout())
    // 移動が終わる前に、古いページで取り直しが成功して保存される
    let outcome!: Outcome
    await act(async () => {
      token.resolve(
        jsonResponse({
          access_token: 'access-2',
          refresh_token: 'refresh-2',
          token_type: 'Bearer',
          expires_in: 3600,
        })
      )
      outcome = await calling
    })
    expect(outcome).toEqual({ error: expect.any(AuthError) })
    expect(outcome).toMatchObject({ error: { code: 'logged_out' } })
    vi.useRealTimers()
    oldPage.unmount()

    await openPage('unauthenticated')

    expect(window.sessionStorage.getItem(USER_STORE_KEY)).toBeNull()
    expect(revokedTokens()).toEqual(['refresh-2'])
  })

  it('移った先のページで、取り消しの応答が時間切れのあとに届いてもセッションは戻らない', async () => {
    const revocation = deferredResponse()
    stubAuthServer({ revocation: () => revocation.promise })
    storeSession()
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
})

describe('取り直し', () => {
  it('応答が止まっても 10 秒で失敗し、待っていた呼び出しも返り、次の呼び出しは新しく取り直す', async () => {
    let tokenRequests = 0
    stubAuthServer({
      token: () => {
        tokenRequests += 1
        return tokenRequests === 1
          ? NEVER
          : Promise.resolve(
              jsonResponse({
                access_token: 'access-2',
                refresh_token: 'refresh-2',
                token_type: 'Bearer',
                expires_in: 3600,
              })
            )
      },
    })
    storeSession()
    await openPage('authenticated')
    // SDK が通信に仕掛ける時間切れも偽の時計で進めるため、通信を始める前に差し替える
    const { calling: first } = await startRefresh(['Date', 'setTimeout', 'clearTimeout'])
    const second = callApi()

    await act(() => vi.advanceTimersByTimeAsync(10_000))
    const outcomes = await Promise.all([first, second])

    // 通信の時間切れなので、ログインし直しにはしない
    expect(outcomes.every((o) => 'error' in o && !(o.error instanceof LoginRequiredError))).toBe(
      true
    )
    expect(assign).not.toHaveBeenCalled()
    await expect(auth.getAccessToken()).resolves.toBe('access-2')
    expect(requestCount(TOKEN_ENDPOINT)).toBe(2)
  })

  it('期限切れで更新用トークンの無いセッションは、取り直さず（iframe を開かず）未ログインにする', async () => {
    stubAuthServer({})
    storeSession({ refreshToken: null, expiresInSeconds: -10 })

    await openPage('unauthenticated')

    expect(document.querySelector('iframe')).toBeNull()
    expect(window.sessionStorage.getItem(USER_STORE_KEY)).toBeNull()
  })
})

describe('ログインの開始', () => {
  it('通信に失敗したらエラーを表示し、再試行でもパスワードを求める（prompt=login）', async () => {
    let discoveryRequests = 0
    const ok = () =>
      Promise.resolve(
        jsonResponse({
          issuer: AUTHORITY,
          authorization_endpoint: AUTHORIZATION_ENDPOINT,
          token_endpoint: TOKEN_ENDPOINT,
          revocation_endpoint: REVOCATION_ENDPOINT,
          jwks_uri: `${AUTHORITY}/oauth2/jwks`,
        })
      )
    stubAuthServer({
      discovery: () => {
        discoveryRequests += 1
        return discoveryRequests === 1 ? Promise.reject(new TypeError('Failed to fetch')) : ok()
      },
    })
    // ログアウトのあとで、次のログインはパスワードを求める
    window.localStorage.setItem(PROMPT_LOGIN_KEY, '1')
    await openPage('unauthenticated')

    await act(() => auth.login())
    expect(await screen.findByText('error')).toBeInTheDocument()

    // ログイン画面へ移ると、signinRedirect はページが離れるのを待って完了しないので待たない
    void auth.login()
    await vi.waitFor(() => expect(assign).toHaveBeenCalled())

    const authorizeUrls = assign.mock.calls.map(([url]) => new URL(String(url)))
    expect(authorizeUrls).toHaveLength(1)
    expect(authorizeUrls[0].origin + authorizeUrls[0].pathname).toBe(AUTHORIZATION_ENDPOINT)
    expect(authorizeUrls[0].searchParams.get('prompt')).toBe('login')
  })
})
