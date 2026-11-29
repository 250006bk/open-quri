import { useState } from 'react'
import { expect, userEvent } from 'storybook/test'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { HomeScreen } from './home-screen'
import type { CourseSchedule } from './home-screen'
import { AppLayout } from '@/shells/web/components/AppLayout'
import { SidebarContent } from '@/features/navigation'
import { mockSidebarProps } from '@/stories/fixtures/mock-sidebar-data'

const meta = {
  title: 'Screens/HomeScreen',
  component: HomeScreen,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => {
      const [sidebarOpen, setSidebarOpen] = useState(true)
      return (
        <AppLayout
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          sidebar={<SidebarContent {...mockSidebarProps} />}
        >
          <Story />
        </AppLayout>
      )
    },
  ],
} satisfies Meta<typeof HomeScreen>

export default meta
type Story = StoryObj<typeof meta>

/** モックデータの日付（2026-04-15 〜 2026-04-22）の間に固定 */
const MOCK_TODAY = new Date('2026-04-18T12:00:00+09:00')

const mockPromptSuggestions = [
  '今日のおすすめ学習は？',
  'Transformerの概要を教えて',
  '前回の続きから',
]

const mockCourseSchedules: CourseSchedule[] = [
  {
    courseSlug: 'llm-2026s',
    courseTitle: 'LLM講座 2026 Spring',
    totalLectures: 5,
    pastLecture: {
      slug: 'lecture-02',
      title: '第2回 Transformer アーキテクチャ',
      scheduledAt: '2026-04-15T10:00:00+09:00',
    },
    nextLecture: {
      slug: 'lecture-03',
      title: '第3回 ファインチューニングと RLHF',
      scheduledAt: '2026-04-22T10:00:00+09:00',
    },
  },
  {
    courseSlug: 'dl-2026s',
    courseTitle: '深層学習 応用講座 2026 Spring',
    totalLectures: 2,
    pastLecture: {
      slug: 'lecture-01',
      title: '第1回 CNN の復習',
      scheduledAt: '2026-04-15T13:00:00+09:00',
    },
    nextLecture: {
      slug: 'lecture-02',
      title: '第2回 GAN と生成モデル',
      scheduledAt: '2026-04-22T13:00:00+09:00',
    },
  },
  {
    courseSlug: 'ml-intro',
    courseTitle: '機械学習入門 2026',
    totalLectures: 1,
  },
]

/** 講義スケジュールあり（複数コース） */
export const Default: Story = {
  args: {
    greeting: '何について学びますか？',
    promptSuggestions: mockPromptSuggestions,
    courseSchedules: mockCourseSchedules,
    today: MOCK_TODAY,
  },
}

/** 次回講義のみ（まだ講義が開始されていないコース） */
export const NextOnly: Story = {
  args: {
    greeting: '何について学びますか？',
    promptSuggestions: mockPromptSuggestions,
    today: MOCK_TODAY,
    courseSchedules: [
      {
        courseSlug: 'llm-2026s',
        courseTitle: 'LLM講座 2026 Spring',
        totalLectures: 5,
        nextLecture: {
          slug: 'lecture-01',
          title: '第1回 大規模言語モデルの基礎',
          scheduledAt: '2026-04-08T10:00:00+09:00',
        },
      },
    ],
  },
}

/** コースなし（新規ユーザー等） */
export const NoCourses: Story = {
  args: {
    greeting: '何について学びますか？',
    courseSchedules: [],
  },
}

/** 提供終了したコースあり。通常の一覧には出ず、折りたたみ領域から開ける（既定は閉） */
export const WithClosedCourse: Story = {
  args: {
    greeting: '何について学びますか？',
    promptSuggestions: mockPromptSuggestions,
    today: MOCK_TODAY,
    courseSchedules: [
      ...mockCourseSchedules,
      {
        courseSlug: 'nlp-2025f',
        courseTitle: '自然言語処理 2025 Fall',
        totalLectures: 8,
        closed: true,
      },
    ],
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('button', { name: /自然言語処理 2025 Fall/ })).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: /提供終了したコース/ }))
    await expect(canvas.getByRole('button', { name: /自然言語処理 2025 Fall/ })).toBeVisible()
  },
}

/** UI が英語でも、コースと講義の本文は選択された翻訳の言語で表示される。 */
export const ArabicContentAndEnglishFallback: Story = {
  globals: { locale: 'en' },
  args: {
    greeting: 'What would you like to learn?',
    today: MOCK_TODAY,
    courseSchedules: [
      {
        courseSlug: 'llm-2026s',
        courseTitle: 'Quri: مقدمة في النماذج اللغوية',
        courseTitleLocale: 'ar',
        totalLectures: 1,
        nextLecture: {
          slug: 'lecture-01',
          title: 'https://example.com — هندسة بنية المحول',
          titleLocale: 'ar',
          scheduledAt: '2026-04-22T10:00:00+09:00',
        },
      },
      {
        courseSlug: 'ml-intro',
        courseTitle: 'Intro to Machine Learning 2026',
        courseTitleLocale: 'en',
        totalLectures: 1,
      },
    ],
  },
}
