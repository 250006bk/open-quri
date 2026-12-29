import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// デスクトップアプリの準備画面と設定画面。HTML と CSP は apps/desktop が持ち、ここではスクリプトと CSS だけを作る
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  publicDir: false,
  build: {
    // 分けると CSS がスクリプトに入り、画面の CSP が止める
    cssCodeSplit: false,
    rollupOptions: {
      input: path.resolve(__dirname, 'src/main.desktop-setup.tsx'),
      // file: のページは module のスクリプトを読めないので、1 つの古い形のスクリプトにまとめる
      output: { format: 'iife', entryFileNames: 'setup.js', assetFileNames: 'setup[extname]' },
    },
  },
})
