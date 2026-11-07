/// <reference types="vite/client" />
import { useEffect } from 'react'
import type { Preview, ReactRenderer } from '@storybook/react-vite'
import locales from '@quri/contracts/locales'
import { withThemeByClassName } from '@storybook/addon-themes'

import '../src/index.css'
import { applyLocale, isLocale } from '../src/lib/i18n'
import { setCurrentLocale } from '../src/mocks/handlers/users'
import { LocaleProvider } from '../src/app/LocaleProvider'
import { dictionaries, type MessageDict } from '../src/i18n/dictionaries'

// PR #216 が製品辞書を追加するまで、RTL の Storybook 確認用に部分辞書を補う。
// #216 のマージ時にこの一時辞書を削除する。
if (!dictionaries.has('ar')) {
  dictionaries.set('ar', {
    common_close: 'إغلاق',
    nav_menu: 'القائمة',
    nav_panel_open: 'فتح اللوحة',
    nav_side_panel: 'اللوحة الجانبية',
    nav_sidebar_close: 'إغلاق القائمة',
    nav_sidebar_open: 'فتح القائمة',
  } as Partial<MessageDict>)
}

const preview: Preview = {
  globalTypes: {
    locale: {
      name: 'Locale',
      description: 'Display locale',
      defaultValue: 'ja',
      toolbar: {
        icon: 'globe',
        // 言語マスタの全言語。辞書が無い言語は en 辞書へのフォールバックを目視確認できる
        items: locales.map((entry) => ({ value: entry.code, title: entry.local_label })),
        dynamicTitle: true,
      },
    },
  },
  decorators: [
    withThemeByClassName<ReactRenderer>({
      themes: {
        light: '',
        dark: 'dark',
      },
      defaultTheme: 'light',
    }),
    (Story, context) => {
      const raw = context.globals.locale ?? 'ja'
      const locale = isLocale(raw) ? raw : 'ja'
      // locale store を購読する component と LocaleProvider が UI 属性を更新する。
      // MSW content handler の currentLocale も toolbar 切替に合わせる。
      useEffect(() => {
        applyLocale(locale)
        setCurrentLocale(locale)
      }, [locale])
      return (
        <LocaleProvider>
          <Story />
        </LocaleProvider>
      )
    },
  ],
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    layout: 'centered',
    // モバイル幅・ブレークポイント崩れの確認用 viewport プリセット（Storybook 10 ビルトイン）。
    // iOS 固有挙動（dvh / safe-area / 仮想キーボード）は実機 / iOS Simulator で確認する。
    // 個別 story で globals.viewport.value にキーを指定して既定 viewport を切り替える。
    viewport: {
      options: {
        iphoneSE: { name: 'iPhone SE (375×667)', styles: { width: '375px', height: '667px' } },
        iphonePro: { name: 'iPhone Pro (390×844)', styles: { width: '390px', height: '844px' } },
        tablet: { name: 'タブレット (768×1024)', styles: { width: '768px', height: '1024px' } },
        // canvas 幅を固定しないと、デスクトップ用 Story がモバイル配置になる
        desktop: { name: 'デスクトップ (1280×800)', styles: { width: '1280px', height: '800px' } },
        desktopShort: {
          name: 'デスクトップ・低い window (1280×560)',
          styles: { width: '1280px', height: '560px' },
        },
      },
    },
  },
}
export default preview
