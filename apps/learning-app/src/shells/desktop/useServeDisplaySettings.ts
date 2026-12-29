import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from '@/i18n/messages'
import { buildLocaleOptions } from '@/features/settings'
import { useClient } from '@/lib/api-context'
import { applyLocale, invalidateLocalizedReads } from '@/lib/i18n'
import { useLocaleStore } from '@/stores/localeStore'
import { useThemeStore } from '@/stores/themeStore'
import type { DisplayChange, DisplaySettings } from './desktop-bridge'

/** 重ねて開く設定画面（apps/desktop の別のページ）に、この画面が持つ言語と外観を渡し、頼まれたら変える */
export function useServeDisplaySettings(): void {
  const client = useClient()
  const queryClient = useQueryClient()
  const t = useTranslation()
  const theme = useThemeStore((s) => s.theme)

  useEffect(() => void window.quriDesktop?.themeChanged(theme), [theme])

  useEffect(() => {
    const saveLocale = async (locale: string) => {
      const { error } = await client.PATCH('/v1/users/me/settings', {
        body: { display_locale: locale },
      })
      if (error) throw new Error(t('error_generic_description'))
      queryClient.setQueryData(['get', '/v1/users/me/settings'], { display_locale: locale })
      applyLocale(locale)
      invalidateLocalizedReads(queryClient)
    }
    const current = async (): Promise<DisplaySettings> => {
      // 読めなくても、辞書のある言語には切り替えられる
      const available = await client
        .GET('/v1/users/me/available-locales')
        .then(({ data }) => data?.locales ?? [])
        .catch(() => [])
      const { locale } = useLocaleStore.getState()
      return {
        theme: useThemeStore.getState().theme,
        locale,
        locales: buildLocaleOptions(available, locale),
      }
    }
    return window.quriDesktop?.serveDisplaySettings(async (change: DisplayChange | null) => {
      if (change?.kind === 'theme') useThemeStore.getState().setTheme(change.theme)
      if (change?.kind === 'locale') await saveLocale(change.locale)
      return current()
    })
  }, [client, queryClient, t])
}
