import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { BookOpen, Clock } from 'lucide-react'

const meta = {
  title: 'UI/Card',
  component: Card,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: {
    variant: {
      control: 'select',
      options: ['default', 'muted'],
    },
  },
  decorators: [
    (Story) => (
      <div className="max-w-sm">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Card>

export default meta
type Story = StoryObj<typeof meta>

// --- Basic ---

export const Default: Story = {
  render: () => (
    <Card>
      <CardHeader>
        <CardTitle>カードタイトル</CardTitle>
        <CardDescription>カードの説明文がここに入ります。</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-secondary-foreground">
          コンテンツ領域です。任意の要素を配置できます。
        </p>
      </CardContent>
    </Card>
  ),
}

// --- With Footer ---

export const WithFooter: Story = {
  render: () => (
    <Card>
      <CardHeader>
        <CardTitle>設定</CardTitle>
        <CardDescription>通知設定を変更します。</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-secondary-foreground">
          メール通知とプッシュ通知の設定を管理できます。
        </p>
      </CardContent>
      <CardFooter className="justify-end gap-2">
        <Button variant="outline" size="sm">
          キャンセル
        </Button>
        <Button size="sm">保存</Button>
      </CardFooter>
    </Card>
  ),
}

// --- Use Case: Lecture Card ---

export const LectureCard: Story = {
  decorators: [
    (Story) => (
      <div className="max-w-md">
        <Story />
      </div>
    ),
  ],
  render: () => (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="space-y-1.5">
            <CardTitle>第3回: ニューラルネットワーク入門</CardTitle>
            <CardDescription>深層学習の基礎概念と構造を学びます</CardDescription>
          </div>
          <Badge variant="secondary">
            <Clock /> 進行中
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-4 text-sm text-secondary-foreground">
          <span className="flex items-center gap-1.5">
            <BookOpen className="size-4" />
            教材 5件
          </span>
          <span>進捗 60%</span>
        </div>
      </CardContent>
      <CardFooter>
        <Button className="w-full">続きから学習する</Button>
      </CardFooter>
    </Card>
  ),
}

// --- Muted Variant ---

export const Muted: Story = {
  render: () => (
    <Card variant="muted">
      <CardHeader>
        <CardTitle>進捗状況</CardTitle>
        <CardDescription>今週の学習サマリー</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex gap-6 text-sm">
          <div>
            <div className="text-xs text-secondary-foreground">完了</div>
            <div className="text-lg font-semibold">8 / 12</div>
          </div>
          <div>
            <div className="text-xs text-secondary-foreground">次回期限</div>
            <div className="text-lg font-semibold">3月20日</div>
          </div>
        </div>
      </CardContent>
    </Card>
  ),
}

// --- All Variants ---

export const AllVariants: Story = {
  decorators: [
    (Story) => (
      <div className="max-w-md">
        <Story />
      </div>
    ),
  ],
  render: () => (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Default（bordered）</CardTitle>
          <CardDescription>bg-card + border-border</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-secondary-foreground">
            単独配置のカード。ライトモードではボーダーが分離手段。
          </p>
        </CardContent>
      </Card>
      <Card variant="muted">
        <CardHeader>
          <CardTitle>Muted</CardTitle>
          <CardDescription>bg-muted、ボーダーなし</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-secondary-foreground">
            背景色差で分離。グリッド配置や統計ボックスなどボーダーが多くなる場面に。
          </p>
        </CardContent>
      </Card>
    </div>
  ),
}

// --- Card Grid ---

export const CardGrid: Story = {
  decorators: [
    (Story) => (
      <div className="max-w-3xl">
        <Story />
      </div>
    ),
  ],
  render: () => (
    <div className="grid gap-4 sm:grid-cols-2">
      <Card variant="muted">
        <CardHeader>
          <CardTitle>線形代数</CardTitle>
          <CardDescription>ベクトル・行列の基礎</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-secondary-foreground">全10回 · 受講済み</p>
        </CardContent>
      </Card>
      <Card variant="muted">
        <CardHeader>
          <CardTitle>確率統計</CardTitle>
          <CardDescription>確率分布と統計的推定</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-secondary-foreground">全8回 · 進行中</p>
        </CardContent>
      </Card>
      <Card variant="muted">
        <CardHeader>
          <CardTitle>機械学習基礎</CardTitle>
          <CardDescription>教師あり学習と教師なし学習</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-secondary-foreground">全12回 · 未開始</p>
        </CardContent>
      </Card>
      <Card variant="muted">
        <CardHeader>
          <CardTitle>深層学習</CardTitle>
          <CardDescription>CNN・RNN・Transformer</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-secondary-foreground">全15回 · 未開始</p>
        </CardContent>
      </Card>
    </div>
  ),
}
