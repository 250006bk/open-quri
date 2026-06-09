import { useEffect } from 'react'

import { useApi } from '@/lib/api-context'
import { applyLocale, isLocale } from '@/lib/i18n'

/**
 * 起動時に DB 上の言語設定を Zustand store と `<html lang>` に反映する。
 *
 * `useQuery` で `/v1/users/me/settings` を取得し、応答が得られたら
 * `applyLocale` に渡す。別端末ログイン時にも DB 値が初期値になり、localStorage
 * 由来の乖離を起こさない。AppShell から呼ぶ想定だが、settings feature に
 * 配置しているため将来別 page 層でも再利用できる。
 *
 * `useSuspenseQuery` ではなく `useQuery` を使う理由: settings 取得は UI 全体の
 * 前提ではなく一機能 (表示言語) のための補助情報。500 (state inconsistency) や
 * Network 失敗で全 UI を ErrorBoundary に倒すのは過剰反応で、既定 locale (ja)
 * のまま続行する方が UX として穏当。state inconsistency は backend ログで ops
 * に surface される。
 *
 * `useEffect` を使う理由: `applyLocale` は Zustand store と `<html lang>` という
 * React 外部 system への同期 = まさに useEffect の標準ユースケース。render 内で
 * 実行するのは禁忌 (副作用フリーであるべき) であり、data 到着というタイミングに
 * hook できるのは useEffect のみ。idempotent な操作 + deps を `display_locale` に
 * 絞っているため、StrictMode の二重発火や不要な再発火コストも実質ゼロ。
 *
 * 注意: applyLocale は useEffect 内 = paint 後に走るため、`t('key')` を呼ぶ
 * component が AppShell の常時表示領域 (sidebar 等) に置かれた場合、`en` ユーザー
 * は起動時に「ja → en」の一瞬のフラッシュが見える可能性がある。本 PR は
 * SettingsDialog (ユーザー操作で mount される dialog) でしか辞書を使わないため
 * 観測不可能だが、姉妹 PR で sidebar / dashboard を翻訳キー化する際は
 * `useLayoutEffect` への切替を検討すること。
 */
export function useLocaleBootstrap(): void {
  const $api = useApi()
  const { data } = $api.useQuery('get', '/v1/users/me/settings')

  useEffect(() => {
    if (data && isLocale(data.display_locale)) {
      applyLocale(data.display_locale)
    }
  }, [data?.display_locale])
}
