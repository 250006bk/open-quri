interface EnvLike {
  VITE_RECOMMENDATIONS_ENABLED?: string
}

/**
 * 推薦トピック取得（`GET /v1/users/me/recommended-topics`）を有効にするかを解決する純関数。
 *
 * 大規模同時アクセス時の per-request 負荷とサーバ側 PageRank 計算のリスクを避けるため、
 * 既定では無効にして呼び出しを停止する。`VITE_RECOMMENDATIONS_ENABLED=true` を
 * 明示したときだけ有効化する。恒久設計までの暫定措置であり、削除でなくフラグで
 * 再有効化できるようにしている。
 *
 * テスト可能にするため env オブジェクトを引数で受け取れる純関数にしている（既定は import.meta.env）。
 */
export function isRecommendationsEnabled(env: EnvLike = import.meta.env as EnvLike): boolean {
  return env.VITE_RECOMMENDATIONS_ENABLED === 'true'
}
