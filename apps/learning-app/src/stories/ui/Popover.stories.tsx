import type { Meta, StoryObj } from '@storybook/react-vite'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Settings, Info, Bell } from 'lucide-react'

const meta = {
  title: 'UI/Popover',
  component: Popover,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
} satisfies Meta<typeof Popover>

export default meta
type Story = StoryObj<typeof meta>

// --- Basic ---

export const Default: Story = {
  render: () => (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline">ポップオーバーを開く</Button>
      </PopoverTrigger>
      <PopoverContent>
        <div className="grid gap-4">
          <div className="space-y-2">
            <h4 className="text-sm font-medium leading-none">サイズ設定</h4>
            <p className="text-sm text-secondary-foreground">
              コンテンツの表示サイズを調整します。
            </p>
          </div>
          <div className="grid gap-2">
            <div className="grid grid-cols-3 items-center gap-4">
              <Label htmlFor="width">幅</Label>
              <Input id="width" defaultValue="100%" className="col-span-2 h-8" />
            </div>
            <div className="grid grid-cols-3 items-center gap-4">
              <Label htmlFor="height">高さ</Label>
              <Input id="height" defaultValue="auto" className="col-span-2 h-8" />
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  ),
}

// --- Use Case: Quote Info ---

export const QuoteInfo: Story = {
  render: () => (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon">
          <Info />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80">
        <div className="grid gap-3">
          <h4 className="text-sm font-medium">引用情報</h4>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-secondary-foreground">教材</span>
              <span>ニューラルネットワーク入門</span>
            </div>
            <div className="flex justify-between">
              <span className="text-secondary-foreground">ページ</span>
              <span>42 / 120</span>
            </div>
            <div className="flex justify-between">
              <span className="text-secondary-foreground">引用部分</span>
              <span className="text-right max-w-[180px] truncate">活性化関数は非線形変換を...</span>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  ),
}

// --- Use Case: Notification Settings ---

export const NotificationSettings: Story = {
  render: () => (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm">
          <Bell /> 通知設定
        </Button>
      </PopoverTrigger>
      <PopoverContent>
        <div className="grid gap-4">
          <h4 className="text-sm font-medium">通知</h4>
          <div className="space-y-3">
            <label className="flex items-center justify-between">
              <span className="text-sm">メール通知</span>
              <input type="checkbox" defaultChecked className="rounded" />
            </label>
            <label className="flex items-center justify-between">
              <span className="text-sm">期限リマインダー</span>
              <input type="checkbox" defaultChecked className="rounded" />
            </label>
            <label className="flex items-center justify-between">
              <span className="text-sm">成績更新</span>
              <input type="checkbox" className="rounded" />
            </label>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  ),
}

// --- Placement ---

export const Placement: Story = {
  render: () => (
    <div className="flex items-center gap-4">
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm">
            上
          </Button>
        </PopoverTrigger>
        <PopoverContent side="top" className="w-48">
          <p className="text-sm text-secondary-foreground">上方向に表示</p>
        </PopoverContent>
      </Popover>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm">
            下
          </Button>
        </PopoverTrigger>
        <PopoverContent side="bottom" className="w-48">
          <p className="text-sm text-secondary-foreground">下方向に表示</p>
        </PopoverContent>
      </Popover>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm">
            左
          </Button>
        </PopoverTrigger>
        <PopoverContent side="left" className="w-48">
          <p className="text-sm text-secondary-foreground">左方向に表示</p>
        </PopoverContent>
      </Popover>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm">
            右
          </Button>
        </PopoverTrigger>
        <PopoverContent side="right" className="w-48">
          <p className="text-sm text-secondary-foreground">右方向に表示</p>
        </PopoverContent>
      </Popover>
    </div>
  ),
}

// --- Use Case: Settings Popover ---

export const SettingsPopover: Story = {
  render: () => (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon">
          <Settings />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-56">
        <div className="grid gap-3">
          <h4 className="text-sm font-medium flex items-center gap-2">
            <Settings className="size-4" /> 表示設定
          </h4>
          <div className="space-y-2">
            <button className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-accent">
              <span>フォントサイズ</span>
              <Badge variant="secondary">中</Badge>
            </button>
            <button className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-accent">
              <span>行間</span>
              <Badge variant="secondary">1.5</Badge>
            </button>
            <button className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-accent">
              <span>テーマ</span>
              <Badge variant="secondary">自動</Badge>
            </button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  ),
}
