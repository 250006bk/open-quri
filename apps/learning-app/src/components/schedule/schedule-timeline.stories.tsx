import type { Meta, StoryObj } from '@storybook/react-vite'
import { ScheduleTimeline } from './schedule-timeline'
import type { TimelineEntry } from './schedule-timeline'

const meta = {
  title: 'Components/schedule/ScheduleTimeline',
  component: ScheduleTimeline,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="mx-auto max-w-2xl">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ScheduleTimeline>

export default meta
type Story = StoryObj<typeof meta>

// --- ヘルパー ---

/** 基準日から n 日後の 10:00 を生成 */
function dayOffset(base: Date, days: number, hours = 10, minutes = 0): string {
  const d = new Date(base)
  d.setDate(d.getDate() + days)
  d.setHours(hours, minutes, 0, 0)
  return d.toISOString()
}

const TODAY = new Date('2026-04-15T12:00:00+09:00')

const entry = (
  slug: string,
  title: string,
  courseSlug: string,
  courseTitle: string,
  scheduledAt: string
): TimelineEntry => ({ slug, courseSlug, title, courseTitle, scheduledAt })

// --- ストーリー ---

/** 過去と未来の講義が1件ずつ（今日はその間） */
export const PastAndFuture: Story = {
  args: {
    today: TODAY,
    entries: [
      entry('l-01', '第1回 LLMの基礎', 'llm', 'LLM講座 2026 Spring', dayOffset(TODAY, -7)),
      entry('l-01', '第1回 CNNの復習', 'dl', '深層学習 応用講座', dayOffset(TODAY, -7, 13)),
      entry('l-02', '第2回 Transformer', 'llm', 'LLM講座 2026 Spring', dayOffset(TODAY, 7)),
      entry('l-02', '第2回 GANと生成モデル', 'dl', '深層学習 応用講座', dayOffset(TODAY, 7, 13)),
    ],
  },
}

/** 今日が講義日と重なる */
export const TodayHasLecture: Story = {
  args: {
    today: TODAY,
    entries: [
      entry('l-01', '第1回 LLMの基礎', 'llm', 'LLM講座 2026 Spring', dayOffset(TODAY, -7)),
      entry('l-02', '第2回 Transformer', 'llm', 'LLM講座 2026 Spring', dayOffset(TODAY, 0)),
      entry('l-01', '第1回 CNNの復習', 'dl', '深層学習 応用講座', dayOffset(TODAY, 0, 13)),
      entry(
        'l-03',
        '第3回 ファインチューニング',
        'llm',
        'LLM講座 2026 Spring',
        dayOffset(TODAY, 7)
      ),
    ],
  },
}

/** 全て過去（今日が末尾に表示される） */
export const AllPast: Story = {
  args: {
    today: TODAY,
    entries: [
      entry('l-01', '第1回 LLMの基礎', 'llm', 'LLM講座 2026 Spring', dayOffset(TODAY, -14)),
      entry('l-02', '第2回 Transformer', 'llm', 'LLM講座 2026 Spring', dayOffset(TODAY, -7)),
    ],
  },
}

/** 全て未来（今日が先頭に表示される） */
export const AllFuture: Story = {
  args: {
    today: TODAY,
    entries: [
      entry('l-01', '第1回 LLMの基礎', 'llm', 'LLM講座 2026 Spring', dayOffset(TODAY, 7)),
      entry('l-02', '第2回 Transformer', 'llm', 'LLM講座 2026 Spring', dayOffset(TODAY, 14)),
    ],
  },
}

/** 同じ日に複数コースの講義 */
export const SameDayMultipleCourses: Story = {
  args: {
    today: TODAY,
    entries: [
      entry('l-02', '第2回 Transformer', 'llm', 'LLM講座 2026 Spring', dayOffset(TODAY, 7, 10)),
      entry('l-01', '第1回 CNNの復習', 'dl', '深層学習 応用講座', dayOffset(TODAY, 7, 13)),
      entry('l-01', '第1回 機械学習とは', 'ml', '機械学習入門', dayOffset(TODAY, 7, 15)),
    ],
  },
}

/** 講義1件のみ（未来） */
export const SingleFuture: Story = {
  args: {
    today: TODAY,
    entries: [entry('l-01', '第1回 LLMの基礎', 'llm', 'LLM講座 2026 Spring', dayOffset(TODAY, 3))],
  },
}

/** 講義1件のみ（今日） */
export const SingleToday: Story = {
  args: {
    today: TODAY,
    entries: [
      entry('l-01', '第1回 LLMの基礎', 'llm', 'LLM講座 2026 Spring', dayOffset(TODAY, 0, 14)),
    ],
  },
}
