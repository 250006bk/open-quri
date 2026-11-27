// ルートの入口は SDK を読み込まない。使う SDK だけを入れればよいことを確かめる
vi.mock('@auth0/auth0-react', () => {
  throw new Error('ルートの入口から Auth0 SDK を読み込んだ')
})
vi.mock('oidc-client-ts', () => {
  throw new Error('ルートの入口から oidc-client-ts を読み込んだ')
})

describe('入口', () => {
  it('ルート（@quri/auth-react）は SDK に依存せず、useAuth と StaticAuthProvider を出す', async () => {
    const root = await import('./index')

    expect(Object.keys(root).sort()).toEqual([
      'AuthError',
      'LoginRequiredError',
      'StaticAuthProvider',
      'useAuth',
    ])
  })
})
