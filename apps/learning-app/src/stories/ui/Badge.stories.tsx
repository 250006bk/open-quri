import type { Meta, StoryObj } from '@storybook/react-vite'
import { Badge } from '@/components/ui/badge'
import { Clock, CheckCircle, AlertTriangle } from 'lucide-react'

const meta = {
  title: 'UI/Badge',
  component: Badge,
  tags: ['autodocs'],
  argTypes: {
    variant: {
      control: 'select',
      options: ['default', 'secondary', 'destructive', 'outline'],
    },
  },
} satisfies Meta<typeof Badge>

export default meta
type Story = StoryObj<typeof meta>

// --- Variants ---

export const Default: Story = {
  args: { children: '公開中' },
}

export const Secondary: Story = {
  args: { variant: 'secondary', children: '下書き' },
}

export const Destructive: Story = {
  args: { variant: 'destructive', children: '期限切れ' },
}

export const Outline: Story = {
  args: { variant: 'outline', children: '任意' },
}

// --- With Icon ---

export const WithIcon: Story = {
  render: (args) => (
    <Badge {...args}>
      <CheckCircle /> 完了
    </Badge>
  ),
}

// --- All Variants Gallery ---

export const AllVariants: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Badge variant="default">公開中</Badge>
      <Badge variant="secondary">下書き</Badge>
      <Badge variant="destructive">期限切れ</Badge>
      <Badge variant="outline">任意</Badge>
    </div>
  ),
}

// --- Use Case: Lecture Status ---

export const LectureStatus: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Badge variant="default">
        <CheckCircle /> 受講済み
      </Badge>
      <Badge variant="secondary">
        <Clock /> 進行中
      </Badge>
      <Badge variant="destructive">
        <AlertTriangle /> 未提出
      </Badge>
    </div>
  ),
}
