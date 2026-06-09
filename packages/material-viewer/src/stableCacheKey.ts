/** pre-signed URL からクエリパラメータを除いた安定キーを返す */
export function stableCacheKey(url: string): string {
  try {
    const u = new URL(url)
    return u.origin + u.pathname
  } catch {
    return url
  }
}
