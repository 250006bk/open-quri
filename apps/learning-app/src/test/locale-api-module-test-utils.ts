/** API module mock へテスト用 GET/PATCH 関数を設定する。 */
export function createLocaleApiMockModule<T>(actual: T, get: unknown, patch: unknown) {
  return { ...actual, api: { GET: get, PATCH: patch } }
}
