interface EnvLike {
  VITE_MATERIAL_CARD_LAYOUT_ENABLED?: string
}

/**
 * 教材一覧を新レイアウト（`MaterialCard` + 3 列グリッド）で表示するかを解決する純関数。
 *
 * 3 列化でカード幅が約 378px から約 248px に縮み、長い教材名で折返しや視認性が悪化し得る。
 * 実データでの表示確認が済むまで本番へ出さないため、既定では無効にして旧レイアウト
 * （`ContentCard` + 2 列グリッド）を使う。`VITE_MATERIAL_CARD_LAYOUT_ENABLED=true` を
 * 明示したときだけ新レイアウトにする。
 *
 * テスト可能にするため env オブジェクトを引数で受け取れる純関数にしている（既定は import.meta.env）。
 */
export function isMaterialCardLayoutEnabled(env: EnvLike = import.meta.env as EnvLike): boolean {
  return env.VITE_MATERIAL_CARD_LAYOUT_ENABLED === 'true'
}
