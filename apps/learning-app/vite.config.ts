/// <reference types="vitest/config" />
import path from 'path'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin'
import { playwright } from '@vitest/browser-playwright'

function mockApiPlugin(): Plugin {
  const courses = [
    { slug: 'llm-2026s', title: 'LLM講座 2026 Spring', start_date: '2026-04-01' },
    { slug: 'dl-2026s', title: '深層学習 応用講座 2026 Spring', start_date: '2026-04-15' },
    { slug: 'ml-intro', title: '機械学習入門 2026', start_date: null },
  ]
  const lectures: Record<
    string,
    Array<{ slug: string; title: string; scheduled_at: string | null }>
  > = {
    'llm-2026s': [
      {
        slug: 'lecture-01',
        title: '第1回 大規模言語モデルの基礎',
        scheduled_at: '2026-04-08T10:00:00+09:00',
      },
      {
        slug: 'lecture-02',
        title: '第2回 Transformer アーキテクチャ',
        scheduled_at: '2026-04-15T10:00:00+09:00',
      },
      {
        slug: 'lecture-03',
        title: '第3回 ファインチューニングと RLHF',
        scheduled_at: '2026-04-22T10:00:00+09:00',
      },
      {
        slug: 'lecture-04',
        title: '第4回 プロンプトエンジニアリング',
        scheduled_at: '2026-05-06T10:00:00+09:00',
      },
      { slug: 'lecture-05', title: '第5回 RAG と応用', scheduled_at: null },
    ],
    'dl-2026s': [
      { slug: 'lecture-01', title: '第1回 CNN の復習', scheduled_at: '2026-04-15T13:00:00+09:00' },
      {
        slug: 'lecture-02',
        title: '第2回 GAN と生成モデル',
        scheduled_at: '2026-04-22T13:00:00+09:00',
      },
    ],
    'ml-intro': [{ slug: 'lecture-01', title: '第1回 機械学習とは', scheduled_at: null }],
  }

  return {
    name: 'mock-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        // Skip mocking if API base URL is configured (e.g., Docker Compose)
        if (process.env.VITE_API_BASE_URL) return next()

        if (!req.url?.startsWith('/v1/')) return next()

        res.setHeader('Content-Type', 'application/json')

        // GET /v1/courses
        if (req.url === '/v1/courses' && req.method === 'GET') {
          return res.end(JSON.stringify(courses))
        }

        // GET /v1/courses/:slug/lectures
        const lecturesMatch = req.url.match(/^\/v1\/courses\/([^/]+)\/lectures$/)
        if (lecturesMatch && req.method === 'GET') {
          return res.end(JSON.stringify(lectures[lecturesMatch[1]] ?? []))
        }

        // GET /v1/courses/:slug/lectures/:lectureSlug
        const lectureMatch = req.url.match(/^\/v1\/courses\/([^/]+)\/lectures\/([^/]+)$/)
        if (lectureMatch && req.method === 'GET') {
          const [, slug, lectureSlug] = lectureMatch
          const courseLectures = lectures[slug] ?? []
          const lecture = courseLectures.find((l) => l.slug === lectureSlug)
          if (lecture) {
            return res.end(
              JSON.stringify({
                slug: lecture.slug,
                title: lecture.title,
                scheduled_at: lecture.scheduled_at,
                topics: [],
              })
            )
          }
          res.statusCode = 404
          return res.end(JSON.stringify({ detail: 'Lecture not found' }))
        }

        // GET /v1/courses/:slug
        const courseMatch = req.url.match(/^\/v1\/courses\/([^/]+)$/)
        if (courseMatch && req.method === 'GET') {
          const slug = courseMatch[1]
          const course = courses.find((c) => c.slug === slug)
          if (course) return res.end(JSON.stringify(course))
          res.statusCode = 404
          return res.end(JSON.stringify({ detail: 'Course not found' }))
        }

        next()
      })
    },
  }
}

// デスクトップ版（--mode desktop）は、同じ index.html からデスクトップ版のエントリポイントを読み込む
function desktopEntryPlugin(mode: string): Plugin {
  return {
    name: 'desktop-entry',
    // ビルドがエントリポイントを読む前に書き換える
    transformIndexHtml: {
      order: 'pre',
      handler: (html) =>
        mode === 'desktop' ? html.replace('/src/main.tsx', '/src/main.desktop.tsx') : html,
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [desktopEntryPlugin(mode), mockApiPlugin(), react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    // VITE_API_PROXY_TARGET は Docker などサーバー側だけの宛先で、無ければクライアントと兼用の VITE_API_BASE_URL を使う
    proxy:
      process.env.VITE_API_PROXY_TARGET || process.env.VITE_API_BASE_URL
        ? {
            '/v1': {
              target: process.env.VITE_API_PROXY_TARGET || process.env.VITE_API_BASE_URL,
              changeOrigin: true,
            },
          }
        : undefined,
  },
  test: {
    // jsdom の単体テストと、Storybook の play function を Chromium で実行するテストを分ける
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          globals: true,
          environment: 'jsdom',
          setupFiles: './src/test/setup.ts',
        },
      },
      {
        extends: true,
        plugins: [storybookTest({ configDir: path.join(__dirname, '.storybook') })],
        // ログに「new dependencies optimized: <依存>」と「Vite unexpectedly reloaded a test」が出たら、その依存をここに足す
        optimizeDeps: {
          include: ['@auth0/auth0-react', '@radix-ui/react-radio-group', 'oidc-client-ts'],
        },
        test: {
          name: 'storybook',
          // 複数ファイルを同じページで並列に実行するとフォーカスを取り合い、フォーカスを確かめる play function が不安定になる
          fileParallelism: false,
          setupFiles: ['./.storybook/vitest.setup.ts'],
          browser: {
            enabled: true,
            headless: true,
            // CI では runner に入っている Chromium を使い、Playwright のブラウザのダウンロードを省く（手元では Playwright のキャッシュの Chromium を使う）
            provider: playwright({
              launchOptions: process.env.CHROMIUM_EXECUTABLE_PATH
                ? { executablePath: process.env.CHROMIUM_EXECUTABLE_PATH }
                : {},
            }),
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        '**/*.test.{ts,tsx}',
        '**/test/**',
        '**/*.d.ts',
        '**/mocks/**',
        '**/*.stories.{ts,tsx}',
        // API・Router・Suspense を統合したページやサイドバーはモックが多く価値が薄いため、E2E で担保する
        'src/pages/LecturePage.tsx',
        'src/pages/MaterialPage.tsx',
        'src/features/course/components/MaterialSidebar.tsx',
        // shadcn/ui ラッパー: ロジックなし、Radix に委譲するのみ
        'src/components/ui/dropdown-menu.tsx',
      ],
      thresholds: {
        lines: 60,
      },
    },
  },
}))
