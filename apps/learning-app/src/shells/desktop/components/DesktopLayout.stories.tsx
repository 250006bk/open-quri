import { useState } from 'react'
import { Provider as DirectionProvider } from '@radix-ui/react-direction'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, within } from 'storybook/test'
import { mockSidebarProps } from '@/components/screen/_shared/mock-sidebar-data'
import { SidebarContent } from '@/features/navigation'
import { DesktopLayout } from './DesktopLayout'

const meta = {
  title: 'Shells/desktop/DesktopLayout',
  component: DesktopLayout,
  parameters: { layout: 'fullscreen' },
  args: {
    sidebar: <SidebarContent {...mockSidebarProps} />,
    sidebarOpen: true,
    onToggleSidebar: fn(),
    onBack: fn(),
    onForward: fn(),
    children: null,
  },
  render: function Render(args) {
    const [open, setOpen] = useState(args.sidebarOpen)
    return (
      <DesktopLayout {...args} sidebarOpen={open} onToggleSidebar={() => setOpen((v) => !v)}>
        <div className="p-8 text-sm text-muted-foreground">本文</div>
      </DesktopLayout>
    )
  },
} satisfies Meta<typeof DesktopLayout>

export default meta
type Story = StoryObj<typeof meta>

export const SidebarOpen: Story = { args: { title: 'Attention機構の直感的な理解' } }

export const SidebarClosed: Story = { args: { sidebarOpen: false } }

// 右から左の言語でも、信号機のボタンの余白は物理的な左に残る
export const RightToLeft: Story = {
  decorators: [
    (Story) => (
      <DirectionProvider dir="rtl">
        <div dir="rtl">
          <Story />
        </div>
      </DirectionProvider>
    ),
  ],
}

const LONG_TITLE =
  'Transformer の Self-Attention で、Query・Key・Value の行列をどう計算し、スケーリングとソフトマックスを経て出力を得るかを、具体的な数値の例で一つずつ確かめたい'

// 長い題名は一行で省略し、title 属性で全文を見られる（CI は日本語のフォントがなく文字が狭いので、窓を狭めて確かめる）
export const LongTitle: Story = {
  args: { title: LONG_TITLE },
  decorators: [
    (Story) => (
      <div className="w-[720px]">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const title = within(canvasElement).getByText(LONG_TITLE)
    await expect(title.scrollWidth).toBeGreaterThan(title.clientWidth)
    await expect(title).toHaveAttribute('title', LONG_TITLE)
  },
}
