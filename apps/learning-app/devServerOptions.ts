import type { ServerOptions } from 'vite'

interface DevServerEnv {
  VITE_API_PROXY_TARGET?: string
  VITE_API_BASE_URL?: string
  GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN?: string
}

// 教材ファイルは demo-api が /static/materials で配る。Codespaces ではブラウザが demo-api のポートへ直接届かないので、API と同じく dev サーバーを経由させる
const PROXIED_PATHS = ['/v1', '/static/materials'] as const

export function devServerOptions(
  env: DevServerEnv
): Pick<ServerOptions, 'proxy' | 'allowedHosts' | 'host'> {
  // VITE_API_PROXY_TARGET は Docker などサーバー側だけの宛先で、無ければクライアントと兼用の VITE_API_BASE_URL を使う
  const target = env.VITE_API_PROXY_TARGET || env.VITE_API_BASE_URL
  const domain = env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN
  return {
    proxy: target
      ? Object.fromEntries(PROXIED_PATHS.map((path) => [path, { target, changeOrigin: true }]))
      : undefined,
    // Codespaces の転送先（<codespace>-5173.app.github.dev など）は localhost ではないため、Vite の既定では「Blocked request」で断られる
    allowedHosts: domain ? [`.${domain}`] : undefined,
    // Vite の既定の localhost は Codespaces では IPv6 の [::1] だけで待ち、ポートの転送が届かない。0.0.0.0 にせず、転送に要る 127.0.0.1 に絞る
    host: domain ? '127.0.0.1' : undefined,
  }
}
