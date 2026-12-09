import { describe, expect, it } from 'vitest'
import { devServerOptions } from './devServerOptions'

describe('devServerOptions', () => {
  it('API の宛先がなければ、プロキシを置かない', () => {
    expect(devServerOptions({}).proxy).toBeUndefined()
  })

  it('API と教材ファイルの配信を、VITE_API_PROXY_TARGET へ中継する', () => {
    const { proxy } = devServerOptions({
      VITE_API_PROXY_TARGET: 'http://localhost:8001',
      VITE_API_BASE_URL: 'https://example-5173.app.github.dev',
    })

    expect(proxy).toEqual({
      '/v1': { target: 'http://localhost:8001', changeOrigin: true },
      '/static/materials': { target: 'http://localhost:8001', changeOrigin: true },
    })
  })

  it('VITE_API_PROXY_TARGET がなければ、VITE_API_BASE_URL へ中継する', () => {
    const { proxy } = devServerOptions({ VITE_API_BASE_URL: 'http://localhost:8001' })

    expect(proxy?.['/v1']).toEqual({ target: 'http://localhost:8001', changeOrigin: true })
  })

  it('Codespaces では、転送されたポートのホスト名からのアクセスを受け付ける', () => {
    const { allowedHosts } = devServerOptions({
      GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN: 'app.github.dev',
    })

    expect(allowedHosts).toEqual(['.app.github.dev'])
  })

  it('Codespaces の外では、受け付けるホスト名を Vite の既定から広げない', () => {
    expect(devServerOptions({}).allowedHosts).toBeUndefined()
  })

  it('Codespaces では、ポートの転送が届く IPv4 の 127.0.0.1 で待つ', () => {
    const { host } = devServerOptions({
      GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN: 'app.github.dev',
    })

    expect(host).toBe('127.0.0.1')
  })

  it('Codespaces の外では、待ち受けるアドレスを Vite の既定のままにする', () => {
    expect(devServerOptions({}).host).toBeUndefined()
  })
})
