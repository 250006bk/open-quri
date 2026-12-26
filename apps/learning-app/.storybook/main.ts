import type { StorybookConfig } from '@storybook/react-vite'
import { mergeConfig } from 'vite'
import path from 'path'
import { fileURLToPath } from 'node:url'

const dirname = path.dirname(fileURLToPath(import.meta.url))

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.@(ts|tsx)'],
  addons: [
    '@storybook/addon-a11y',
    '@storybook/addon-docs',
    '@storybook/addon-themes',
    '@storybook/addon-mcp',
    '@storybook/addon-vitest',
  ],
  framework: '@storybook/react-vite',
  typescript: {
    reactDocgen: 'react-docgen-typescript',
  },
  async viteFinal(config) {
    const tailwindcss = (await import('@tailwindcss/vite')).default
    return mergeConfig(config, {
      plugins: [tailwindcss()],
      // 既定で無効な推薦カードを Story で見せる。ビルドすると import.meta.env は定数になり Story からは書き換えられないので、ここで決める
      define: { 'import.meta.env.VITE_RECOMMENDATIONS_ENABLED': JSON.stringify('true') },
      resolve: {
        alias: { '@': path.resolve(dirname, '../src') },
      },
    })
  },
}
export default config
