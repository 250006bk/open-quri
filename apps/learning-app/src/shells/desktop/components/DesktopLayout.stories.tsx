import { useState } from 'react'
import { Provider as DirectionProvider } from '@radix-ui/react-direction'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { mockSidebarProps } from '@/components/screen/_shared/mock-sidebar-data'
import { DesktopLayout } from './DesktopLayout'

const meta = {
  title: 'Shells/desktop/DesktopLayout',
  component: DesktopLayout,
  parameters: { layout: 'fullscreen' },
  args: {
    ...mockSidebarProps,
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
