/// <reference types="vite/client" />
import { useEffect } from 'react'
import type { Preview, ReactRenderer } from '@storybook/react-vite'
import { withThemeByClassName } from '@storybook/addon-themes'

import '../src/index.css'
import { applyLocale, isLocale } from '../src/lib/i18n'
import { setCurrentLocale } from '../src/mocks/handlers/users'

const preview: Preview = {
  globalTypes: {
    locale: {
      name: 'Locale',
      description: 'Display locale',
      defaultValue: 'ja',
      toolbar: {
        icon: 'globe',
        items: [
          { value: 'ja', title: '日本語' },
          { value: 'en', title: 'English' },
          // 辞書が無い言語: en 辞書へのフォールバックを目視確認する
          { value: 'fr', title: 'Français' },
        ],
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
      // `key={locale}` でサブツリーを強制再 render し、
      // `m.foo_bar()` を直接呼んでいる component が新しい locale で評価される。
      // toolbar は applyLocale (Zustand + <html lang>) しか駆動しないため、
      // MSW content handler が読む currentLocale も setCurrentLocale で一致駆動し、
      // MSW 経由の title / 問題本文も toolbar 切替に追従させる（source (A)）。
      useEffect(() => {
        applyLocale(locale)
        setCurrentLocale(locale)
      }, [locale])
      return (
        <div key={locale}>
          <Story />
        </div>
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
