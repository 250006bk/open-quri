import type { QueryClient } from '@tanstack/react-query'

import { useLocaleStore, type Locale } from '@/stores/localeStore'

export type { Locale } from '@/stores/localeStore'
// 型ガードは純粋なため localeStore に置き、既存の import のためにここから re-export する
export { isLocale } from '@/stores/localeStore'

/** 辞書の無い言語の UI ラベルが en に戻るのと揃え、backend の行順より en を優先する。`slug` は警告に出すだけ。 */
export function resolveTopicName(
  names: readonly { locale: string; name: string }[],
  viewerLocale: Locale,
  slug?: string
): string | null {
  const viewerMatch = names.find((n) => n.locale === viewerLocale)
  if (viewerMatch) return viewerMatch.name

  const enMatch = names.find((n) => n.locale === 'en')
  if (enMatch) return enMatch.name

  const otherMatch = names.find((n) => n.locale !== viewerLocale)
  if (otherMatch) return otherMatch.name

  console.warn(
    `[resolveTopicName] トピック名が全 locale で欠落しています${slug ? ` (slug: ${slug})` : ''}`
  )
  return null
}

/** HTML 属性と Radix の方向は LocaleProvider が同期する。 */
export function applyLocale(locale: Locale): void {
  useLocaleStore.getState().setLocale(locale)
}

/** 設定言語でドキュメントが決まる教材の読み取り。特定のドキュメントを開く URL は言語に依存しないため含めない。 */
const MATERIAL_READ_PATH =
  /^\/v1\/(?:materials\/[^/]+|courses\/[^/]+(?:\/lectures\/[^/]+)?\/materials)$/

function isMaterialRead(queryKey: readonly unknown[]): boolean {
  return (
    queryKey[0] === 'get' && typeof queryKey[1] === 'string' && MATERIAL_READ_PATH.test(queryKey[1])
  )
}

/** サーバーは PATCH で display_locale が更新されてから新しい locale を返すため、applyLocale ではなく PATCH の成功から呼ぶ。 */
export function invalidateLocalizedReads(queryClient: QueryClient): void {
  // invalidate では再取得まで旧言語の版が出続けるため、教材はキャッシュごと捨てる
  void queryClient.resetQueries({ predicate: (query) => isMaterialRead(query.queryKey) })
  // 新しい localized エンドポイントを取りこぼさないよう広く invalidate し、setQueryData 済みの設定だけ除く
  void queryClient.invalidateQueries({
    predicate: (query) =>
      !(query.queryKey[0] === 'get' && query.queryKey[1] === '/v1/users/me/settings') &&
      !isMaterialRead(query.queryKey),
  })
}
