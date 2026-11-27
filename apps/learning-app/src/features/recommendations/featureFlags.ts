interface EnvLike {
  VITE_RECOMMENDATIONS_ENABLED?: string
}

/** 大規模同時アクセス時の負荷と PageRank 計算のリスクを避けるため、恒久設計までの暫定措置として既定で無効にする */
export function isRecommendationsEnabled(env: EnvLike = import.meta.env as EnvLike): boolean {
  return env.VITE_RECOMMENDATIONS_ENABLED === 'true'
}
