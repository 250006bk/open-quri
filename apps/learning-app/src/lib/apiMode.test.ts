import { describe, it, expect } from 'vitest'
import { resolveApiMode } from './apiMode'

describe('resolveApiMode', () => {
  it('VITE_API_BASE_URL 未設定 → mock', () => {
    expect(resolveApiMode({})).toBe('mock')
  })

  it('VITE_API_BASE_URL 設定 + Auth0 変数すべて未設定 → local', () => {
    expect(resolveApiMode({ VITE_API_BASE_URL: 'http://localhost:8001' })).toBe('local')
  })

  it('VITE_API_BASE_URL 設定 + Auth0 変数 3 つすべて設定 → auth0', () => {
    expect(
      resolveApiMode({
        VITE_API_BASE_URL: 'http://localhost:8001',
        VITE_AUTH0_DOMAIN: 'example.auth0.com',
        VITE_AUTH0_CLIENT_ID: 'client-id',
        VITE_AUTH0_AUDIENCE: 'https://api.example.com',
      })
    ).toBe('auth0')
  })

  it('VITE_API_BASE_URL 設定 + Auth0 変数が 1 つだけ設定 → auth0（部分設定でも auth0 扱い）', () => {
    expect(
      resolveApiMode({
        VITE_API_BASE_URL: 'http://localhost:8001',
        VITE_AUTH0_DOMAIN: 'example.auth0.com',
      })
    ).toBe('auth0')
  })

  it('VITE_API_BASE_URL 設定 + OIDC 変数 2 つ設定 → oidc', () => {
    expect(
      resolveApiMode({
        VITE_API_BASE_URL: 'http://localhost:8001',
        VITE_OIDC_AUTHORITY: 'https://example.authkit.app',
        VITE_OIDC_CLIENT_ID: 'client_01ABC',
      })
    ).toBe('oidc')
  })

  it('OIDC 変数が 1 つだけでも oidc（部分設定は起動時に未設定の変数を示して止める）', () => {
    expect(
      resolveApiMode({
        VITE_API_BASE_URL: 'http://localhost:8001',
        VITE_OIDC_CLIENT_ID: 'client_01ABC',
      })
    ).toBe('oidc')
  })

  it('OIDC 変数と Auth0 変数の両方があれば oidc を優先する', () => {
    expect(
      resolveApiMode({
        VITE_API_BASE_URL: 'http://localhost:8001',
        VITE_OIDC_AUTHORITY: 'https://example.authkit.app',
        VITE_OIDC_CLIENT_ID: 'client_01ABC',
        VITE_AUTH0_DOMAIN: 'example.auth0.com',
        VITE_AUTH0_CLIENT_ID: 'client-id',
        VITE_AUTH0_AUDIENCE: 'https://api.example.com',
      })
    ).toBe('oidc')
  })
})
