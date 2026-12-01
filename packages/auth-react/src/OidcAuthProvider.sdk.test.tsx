import { useLayoutEffect } from 'react'
import { act, render, screen } from '@testing-library/react'
import { User } from 'oidc-client-ts'
import { AuthError, LoginRequiredError, useAuth, type Auth } from './auth'
import { OidcAuthProvider } from './OidcAuthProvider'

// 本物の oidc-client-ts で、取り直し・取り消し・ログイン開始の通信がどの順・どの結果で応答しても、正しく振る舞うことを確かめる

const AUTHORITY = 'https://example.authkit.app'
const CLIENT_ID = 'client_01QURI'
const USER_STORE_KEY = `quri.auth.user:${AUTHORITY}:${CLIENT_ID}`
const DISCOVERY_ENDPOINT = `${AUTHORITY}/.well-known/openid-configuration`
const AUTHORIZATION_ENDPOINT = `${AUTHORITY}/oauth2/authorize`
const TOKEN_ENDPOINT = `${AUTHORITY}/oauth2/token`
const REVOCATION_ENDPOINT = `${AUTHORITY}/oauth2/revoke`
const PROMPT_LOGIN_KEY = 'quri.auth.prompt-login'
const LOGOUT_PENDING_KEY = 'quri.auth.logout-pending'

let auth: Auth

/** タブごとの最後の useAuth() の値。2 つのタブを同時に開くテストで使う */
const tabs: Record<string, Auth> = {}

function Probe({ tab }: Readonly<{ tab?: string }>) {
  const value = useAuth()
  // 画面の更新と同じコミットの中で値を渡す。useEffect だと描画のあとに遅れて走り、findByText が画面の状態を見つけた時点で auth がまだ前の値のことがある
  useLayoutEffect(() => {
    auth = value
    tabs[tab ?? ''] = value
  })
  return <p>{tab ? `${tab}: ${value.status}` : value.status}</p>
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

/** 保存済みのセッションを置く。refreshToken が null なら更新用トークンの無いセッション、expiresInSeconds が null なら期限の分からないセッション */
function storeSession({
  sub = 'user_01',
  accessToken = 'access-1',
  refreshToken = 'refresh-1',
  expiresInSeconds = 3600,
}: {
  sub?: string
  accessToken?: string
  refreshToken?: string | null
  expiresInSeconds?: number | null
} = {}) {
  const now = Math.floor(Date.now() / 1000)
  window.localStorage.setItem(
    USER_STORE_KEY,
    new User({
      access_token: accessToken,
      refresh_token: refreshToken ?? undefined,
      token_type: 'Bearer',
      scope: 'openid profile email offline_access',
      profile: { sub, iss: AUTHORITY, aud: CLIENT_ID, exp: now + 3600, iat: now },
      expires_at: expiresInSeconds === null ? undefined : now + expiresInSeconds,
    }).toStorageString()
  )
}

/** 1 つのページ（ドキュメント）を開く。移動を模すときは unmount してから次を開く */
function renderPage({
  onLoginComplete = vi.fn(),
  tab,
}: { onLoginComplete?: () => void; tab?: string } = {}) {
  return render(
    <OidcAuthProvider
      authority={AUTHORITY}
      clientId={CLIENT_ID}
      redirectUri="https://app.example.com"
      onLoginComplete={onLoginComplete}
    >
      <Probe tab={tab} />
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
      if (error instanceof LoginRequiredError) auth.login()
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

/** Web Locks API の代わり。同じ名前のロックを、頼まれた順に 1 つずつ渡す。waiting はまだロックを得ていない数 */
function stubWebLocks() {
  let tail: Promise<unknown> = Promise.resolve()
  const status = { waiting: 0 }
  const locks = {
    request: (_name: string, task: () => Promise<unknown>) => {
      status.waiting += 1
      const run = tail.then(() => {
        status.waiting -= 1
        return task()
      })
      tail = run.catch(() => undefined)
      return run
    },
  }
  vi.stubGlobal('navigator', Object.assign(Object.create(window.navigator), { locks }))
  return status
}

function tokenBody(accessToken: string, refreshToken: string) {
  return {
    access_token: accessToken,
    refresh_token: refreshToken,
    token_type: 'Bearer',
    expires_in: 3600,
  }
}

function tokenResponse(accessToken: string, refreshToken: string) {
  return jsonResponse(tokenBody(accessToken, refreshToken))
}

/** 署名は確かめられないので、中身だけの ID トークン */
function unsignedIdToken(claims: object): string {
  const encode = (part: object) => btoa(JSON.stringify(part)).replace(/=+$/, '')
  return `${encode({ alg: 'none' })}.${encode(claims)}.`
}

const assign = vi.fn()

beforeEach(() => {
  assign.mockClear()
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

    act(() => auth.logout())
    let outcome!: Outcome
    await act(async () => {
      token.resolve(jsonResponse({ error: 'invalid_grant' }, 400))
      outcome = await calling
    })

    // ログインし直しではなく、ログアウトしたことを返す
    expect(outcome).toEqual({ error: expect.any(AuthError) })
    expect(outcome).toMatchObject({ error: { code: 'logged_out' } })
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
    act(() => auth.logout())
    // 移動が終わる前に、古いページで取り直しが成功して保存される
    let outcome!: Outcome
    await act(async () => {
      token.resolve(tokenResponse('access-2', 'refresh-2'))
      outcome = await calling
    })
    expect(outcome).toEqual({ error: expect.any(AuthError) })
    expect(outcome).toMatchObject({ error: { code: 'logged_out' } })
    vi.useRealTimers()
    oldPage.unmount()

    await openPage('unauthenticated')

    expect(window.localStorage.getItem(USER_STORE_KEY)).toBeNull()
    expect(window.localStorage.getItem(LOGOUT_PENDING_KEY)).toBeNull()
    expect(revokedTokens()).toEqual(['refresh-2'])
  })

  it('移った先のページで、取り消しの応答が時間切れのあとに届いてもセッションは戻らない', async () => {
    const revocation = deferredResponse()
    stubAuthServer({ revocation: () => revocation.promise })
    storeSession()
    const oldPage = await openPage('authenticated')
    act(() => auth.logout())
    oldPage.unmount()
    vi.useFakeTimers({ toFake: ['setTimeout'] })

    renderPage()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    await act(() => vi.advanceTimersByTimeAsync(3000))
    vi.useRealTimers()
    expect(await screen.findByText('unauthenticated')).toBeInTheDocument()
    expect(warn).toHaveBeenCalledWith('[auth] Refresh token revocation timed out')

    revocation.resolve(new Response(null, { status: 200 }))
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)))

    expect(window.localStorage.getItem(USER_STORE_KEY)).toBeNull()
    expect(revokedTokens()).toEqual(['refresh-1'])
  })
})

describe('保存済みのトークン', () => {
  it('取り出すあいだにログアウトしたら、そのトークンを返さない', async () => {
    stubAuthServer({})
    storeSession()
    await openPage('authenticated')

    const pending = auth.getAccessToken()
    act(() => auth.logout())

    await expect(pending).rejects.toMatchObject({ code: 'logged_out' })
  })
})

describe('細工したリンク', () => {
  it('URL の state にセッションの保存キーの名前を入れられても、保存済みのセッションは消えない', async () => {
    stubAuthServer({})
    storeSession()
    // SDK は URL の state をキーにして、保存済みの state を取り出して消す
    window.history.replaceState(null, '', `/?code=x&state=user:${AUTHORITY}:${CLIENT_ID}`)

    renderPage()
    await screen.findByText('error')

    expect(subOfStoredSession()).toBe('user_01')
  })
})

describe('取り直し', () => {
  it('応答が止まっても 10 秒で失敗し、待っていた呼び出しも返り、次の呼び出しは新しく取り直す', async () => {
    let tokenRequests = 0
    stubAuthServer({
      token: () => {
        tokenRequests += 1
        return tokenRequests === 1 ? NEVER : Promise.resolve(tokenResponse('access-2', 'refresh-2'))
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
    expect(window.localStorage.getItem(USER_STORE_KEY)).toBeNull()
  })

  it('認可サーバーが期限を返さなかったトークンは、取り直さずに使う', async () => {
    stubAuthServer({})
    storeSession({ expiresInSeconds: null })
    await openPage('authenticated')

    await expect(auth.getAccessToken()).resolves.toBe('access-1')
    await expect(auth.getAccessToken()).resolves.toBe('access-1')
    expect(requestCount(TOKEN_ENDPOINT)).toBe(0)
  })

  it('2 つのタブで同時に期限が近づいても、更新用トークンを使うのは 1 回で、両方のタブが新しいトークンを得る', async () => {
    stubWebLocks()
    const token = deferredResponse()
    stubAuthServer({ token: () => token.promise })
    storeSession()
    renderPage({ tab: 'A' })
    renderPage({ tab: 'B' })
    await screen.findByText('A: authenticated')
    await screen.findByText('B: authenticated')
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Date.now() + 3590 * 1000)

    const fromA = tabs.A.getAccessToken()
    const fromB = tabs.B.getAccessToken()
    await vi.waitFor(() => expect(requestCount(TOKEN_ENDPOINT)).toBe(1))
    token.resolve(tokenResponse('access-2', 'refresh-2'))

    await expect(Promise.all([fromA, fromB])).resolves.toEqual(['access-2', 'access-2'])
    expect(requestCount(TOKEN_ENDPOINT)).toBe(1)
  })
})

describe('共有のセッションの入れ替わり', () => {
  it('ほかのタブで別の利用者がログインしたら、このタブはその利用者のトークンを使わずトップへ移る', async () => {
    stubAuthServer({})
    storeSession()
    await openPage('authenticated')
    // 共用の端末で、ほかのタブから別の利用者がログインし直した
    storeSession({ sub: 'user_02', accessToken: 'access-other', refreshToken: 'refresh-other' })

    const failure = auth.getAccessToken()

    await expect(failure).rejects.toBeInstanceOf(AuthError)
    await expect(failure).rejects.toMatchObject({ code: 'logged_out' })
    expect(assign).toHaveBeenCalledWith(window.location.origin)
  })
})

describe('共用の端末での利用者の交代', () => {
  it('前の利用者の取り直しの応答を待つあいだに別の利用者がログインしても、遅れた応答で前の利用者に戻さない', async () => {
    const locks = stubWebLocks()
    const refreshResponse = deferredResponse()
    let tokenRequests = 0
    stubAuthServer({
      token: () => {
        tokenRequests += 1
        if (tokenRequests === 1) return refreshResponse.promise
        const now = Math.floor(Date.now() / 1000)
        return Promise.resolve(
          jsonResponse({
            ...tokenBody('access-b', 'refresh-b'),
            id_token: unsignedIdToken({
              iss: AUTHORITY,
              aud: CLIENT_ID,
              sub: 'user_02',
              exp: now + 3600,
              iat: now,
            }),
          })
        )
      },
    })
    storeSession()
    await openPage('authenticated')
    // 別の利用者がログインを始める（SDK は state を localStorage に置く）
    auth.login()
    await vi.waitFor(() => expect(assign).toHaveBeenCalled())
    const state = new URL(String(assign.mock.calls[0][0])).searchParams.get('state')
    // 前の利用者のタブで取り直しが始まり、応答を待つ
    const { calling } = await startRefresh()

    // 別のタブで、認可サーバーから戻ってくる
    window.history.replaceState(null, '', `/?code=abc&state=${state}`)
    renderPage({ tab: 'B' })
    // ログインからの戻りが、ロックを待つか、セッションを保存し終えるまで進める
    await vi.waitFor(() =>
      expect(locks.waiting > 0 || subOfStoredSession() === 'user_02').toBe(true)
    )
    await act(async () => {
      refreshResponse.resolve(tokenResponse('access-a2', 'refresh-a2'))
      await calling
    })
    await screen.findByText('B: authenticated')

    expect(subOfStoredSession()).toBe('user_02')
  })
})

describe('ログインからの戻りとほかのタブのログアウト', () => {
  it('認可コードを交換するあいだにほかのタブでログアウトしたら、パスワードを求める印を残し、そのセッションも消す', async () => {
    stubWebLocks()
    const exchange = deferredResponse()
    stubAuthServer({
      token: () => exchange.promise,
      revocation: () => Promise.resolve(new Response(null)),
    })
    // タブ B は先に開いておく（ログアウトを押すタブ）
    renderPage({ tab: 'B' })
    await screen.findByText('B: unauthenticated')
    // タブ A がログインを始め、認可サーバーから戻って認可コードを交換する
    tabs.B.login()
    await vi.waitFor(() => expect(assign).toHaveBeenCalled())
    const state = new URL(String(assign.mock.calls[0][0])).searchParams.get('state')
    window.history.replaceState(null, '', `/?code=abc&state=${state}`)
    const tabA = renderPage({ tab: 'A' })
    await vi.waitFor(() => expect(requestCount(TOKEN_ENDPOINT)).toBe(1))

    act(() => tabs.B.logout())
    const now = Math.floor(Date.now() / 1000)
    await act(async () => {
      exchange.resolve(
        jsonResponse({
          ...tokenBody('access-a', 'refresh-a'),
          id_token: unsignedIdToken({
            iss: AUTHORITY,
            aud: CLIENT_ID,
            sub: 'user_01',
            exp: now + 3600,
            iat: now,
          }),
        })
      )
    })
    await screen.findByText('A: unauthenticated')
    tabA.unmount()

    expect(window.localStorage.getItem(USER_STORE_KEY)).toBeNull()
    expect(revokedTokens()).toEqual(['refresh-a'])
    // 次のログインはパスワードを求める
    await openPage('unauthenticated')
    assign.mockClear()
    auth.login()
    await vi.waitFor(() => expect(assign).toHaveBeenCalled())
    expect(new URL(String(assign.mock.calls[0][0])).searchParams.get('prompt')).toBe('login')
  })
})

describe('ログインからの戻り', () => {
  it('認可コードを 1 回だけ交換して URL のパスを残し、login に渡した returnTo で onLoginComplete を 1 回だけ呼び、開き直しても呼ばない', async () => {
    const now = Math.floor(Date.now() / 1000)
    stubAuthServer({
      token: () =>
        Promise.resolve(
          jsonResponse({
            ...tokenBody('access-1', 'refresh-1'),
            id_token: unsignedIdToken({
              iss: AUTHORITY,
              aud: CLIENT_ID,
              sub: 'user_01',
              exp: now + 3600,
              iat: now,
            }),
          })
        ),
    })
    const signedOutPage = await openPage('unauthenticated')
    auth.login({ returnTo: '/courses/1' })
    await vi.waitFor(() => expect(assign).toHaveBeenCalled())
    const state = new URL(String(assign.mock.calls[0][0])).searchParams.get('state')
    signedOutPage.unmount()

    // 認可サーバーから戻ってきたページ
    window.history.replaceState(null, '', `/courses?code=abc&state=${state}`)
    const onLoginComplete = vi.fn()
    const callbackPage = renderPage({ onLoginComplete })
    await screen.findByText('authenticated')
    callbackPage.unmount()
    // 同じページを開き直す
    const onReopen = vi.fn()
    renderPage({ onLoginComplete: onReopen })
    await screen.findByText('authenticated')

    expect(onLoginComplete.mock.calls).toEqual([['/courses/1']])
    expect(onReopen).not.toHaveBeenCalled()
    // 認可コードは使い切りなので、交換は 1 回だけ。URL からは code / state だけを消し、パスは残す
    expect(requestCount(TOKEN_ENDPOINT)).toBe(1)
    expect(window.location.pathname).toBe('/courses')
    expect(window.location.search).toBe('')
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

    act(() => auth.login())
    expect(await screen.findByText('error')).toBeInTheDocument()
    expect(auth).toMatchObject({ error: { code: 'network_error' } })

    auth.login()
    await vi.waitFor(() => expect(assign).toHaveBeenCalled())

    const authorizeUrls = assign.mock.calls.map(([url]) => new URL(String(url)))
    expect(authorizeUrls).toHaveLength(1)
    expect(authorizeUrls[0].origin + authorizeUrls[0].pathname).toBe(AUTHORIZATION_ENDPOINT)
    expect(authorizeUrls[0].searchParams.get('prompt')).toBe('login')
  })
})

function subOfStoredSession(): string | undefined {
  const stored = window.localStorage.getItem(USER_STORE_KEY)
  return stored === null ? undefined : User.fromStorageString(stored).profile.sub
}
