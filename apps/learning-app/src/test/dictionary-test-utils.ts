/** 実辞書を保ったまま部分的な ar 辞書を登録したテスト用 registry を作る。 */
export function buildArabicFixtureRegistry<
  T extends { dictionaries: ReadonlyMap<string, unknown> },
  Build extends (modules: Record<string, unknown>) => unknown,
>(
  actual: T & { buildDictionaries: Build },
  arabicMessages: Record<string, string>
): ReturnType<Build> {
  const modules = Object.fromEntries(
    [...actual.dictionaries].map(([code, dictionary]) => [`./locales/${code}.json`, dictionary])
  )
  return actual.buildDictionaries({
    ...modules,
    './locales/ar.json': arabicMessages,
  }) as ReturnType<Build>
}
