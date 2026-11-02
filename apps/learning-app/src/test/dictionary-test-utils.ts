/** 実辞書を保ったまま部分的な ar 辞書を登録したテスト用 module を作る。 */
export function createArabicFixtureDictionaryModule<
  T extends {
    dictionaries: ReadonlyMap<string, unknown>
    buildDictionaries: (modules: Record<string, unknown>) => object
  },
>(actual: T, arabicMessages: Record<string, string>) {
  const modules = Object.fromEntries(
    [...actual.dictionaries].map(([code, dictionary]) => [`./locales/${code}.json`, dictionary])
  )
  const registry = actual.buildDictionaries({ ...modules, './locales/ar.json': arabicMessages })
  return { ...actual, ...registry }
}
