import type { QueryClient } from '@tanstack/react-query'

import { toUiLocale, useLocaleStore, type Locale } from '@/stores/localeStore'

export type { Locale } from '@/stores/localeStore'
// 型ガードは純粋なため localeStore に置く。本 module はその re-export で
// 既存 import 互換を維持する。
export { isLocale } from '@/stores/localeStore'

/**
 * トピック名を viewer_locale 優先で解決する。
 *
 * 解決順序:
 * 1. viewer の表示 locale に一致する名称
 * 2. en の名称
 * 3. names 配列内の他 locale の名称（最初に見つかったもの）
 * 4. いずれも存在しない場合は null（呼び出し側は非表示にする）
 *
 * en を優先するのは、辞書を持たない locale の静的 UI ラベルが en に
 * フォールバックするのと揃えるため。backend の行順は契約ではないので、
 * 配列順に依存して表示言語が変わらないようにする。
 *
 * slug へのフォールバックは行わない。全 locale とも名称が存在しない場合は
 * ops コンソールに警告を出力する。`slug` を渡すと、どのトピックが欠落して
 * いるかを警告に含めて特定しやすくする（診断用途。解決ロジックには影響しない）。
 */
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

/**
 * 現在の表示ロケールを Zustand store と `<html lang>` に反映する。
 *
 * locale 切替後の再 render は AppShell の `<div key={locale}>` による subtree
 * remount で全画面に伝播する。AppShell 外 (Quiz / Material 等) で再 render を
 * 起こしたい場合は、各 component で `useLocaleStore` を直接 subscribe する。
 *
 * `<html lang>` には生の locale ではなく UI ラベルの言語 (`toUiLocale`) を入れる。
 * 辞書の無い locale (fr 等) の静的ラベルは en にフォールバックするため、生の
 * locale を入れると英語ラベルを fr と誤って宣言してしまう。コンテンツ本文の
 * 言語は FE では不明なため、要素単位の `lang` 付与は将来対応とする。
 */
export function applyLocale(locale: Locale): void {
  useLocaleStore.getState().setLocale(locale)
  if (typeof document !== 'undefined') {
    document.documentElement.lang = toUiLocale(locale)
  }
}

/**
 * 設定言語でドキュメントが決まる教材の読み取り（教材詳細・コース／講義の教材一覧）。
 * キーは URL テンプレートのまま（`{material_id}` 等）で、特定のドキュメントを開く
 * `/v1/materials/{material_id}/documents/{document_id}` は言語に依存しないため含めない。
 */
const MATERIAL_READ_PATH =
  /^\/v1\/(?:materials\/[^/]+|courses\/[^/]+(?:\/lectures\/[^/]+)?\/materials)$/

function isMaterialRead(queryKey: readonly unknown[]): boolean {
  return (
    queryKey[0] === 'get' && typeof queryKey[1] === 'string' && MATERIAL_READ_PATH.test(queryKey[1])
  )
}

/**
 * 言語切替コミット後、受講生向け read のキャッシュを破棄して再取得させる。
 *
 * 言語切替は楽観的に `applyLocale` を呼ぶが、サーバーの locale 解決は
 * `user_settings.display_locale` が PATCH で更新されて初めて新 locale になる。
 * そのため本関数は `applyLocale` ではなく PATCH 成功 (mutation.onSuccess) から
 * 呼び、コミット後に初めて新 locale を返すサーバーへ refetch をかける。
 *
 * 教材の読み取りは invalidate ではなく reset する。invalidate だと再取得が終わるまで
 * 旧言語の版（タイトル・改訂日時・content_url）が表示され続けるため、キャッシュごと捨てて
 * 新しい設定の版が届くまで読み込み中にする。
 *
 * それ以外は broad 方式: 設定 query (`/v1/users/me/settings`) 以外の全 query を invalidate
 * する。設定 query は SettingsForm が `setQueryData` 済みのため除外する。新しい
 * localized エンドポイントが増えても取りこぼさず、threads 等 (snapshot・単一 title) も
 * refetch されるが返却値は locale 不変のため無害。
 */
export function invalidateLocalizedReads(queryClient: QueryClient): void {
  void queryClient.resetQueries({ predicate: (query) => isMaterialRead(query.queryKey) })
  void queryClient.invalidateQueries({
    predicate: (query) =>
      !(query.queryKey[0] === 'get' && query.queryKey[1] === '/v1/users/me/settings') &&
      !isMaterialRead(query.queryKey),
  })
}

/**
 * `Intl.DateTimeFormat` の薄いラッパ。
 *
 * 言語コードをそのまま `Intl.DateTimeFormat` に渡すため、辞書の無い言語 (fr 等) も
 * その言語の書式になる。
 *
 * - `style='long'`: `2026年4月30日` / `April 30, 2026`
 * - `style='short'`: `2026/04/30` / `4/30/2026`
 *
 * 不正な input (NaN / null / undefined / 解釈不能な文字列) は空文字列を返す。
 */
export function formatDate(
  date: Date | string | null | undefined,
  locale: Locale,
  style: 'short' | 'long' = 'long'
): string {
  if (date == null) return ''
  const d = typeof date === 'string' ? new Date(date) : date
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat(locale, { dateStyle: style }).format(d)
}
