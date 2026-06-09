import type { Meta, StoryObj } from '@storybook/react-vite'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Search, Mail } from 'lucide-react'

// --- Input ---

const meta = {
  title: 'UI/Input',
  component: Input,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  decorators: [
    (Story) => (
      <div className="w-80">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Input>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  args: { placeholder: 'メールアドレス' },
}

export const WithLabel: Story = {
  render: () => (
    <div className="grid gap-2">
      <Label htmlFor="email">メールアドレス</Label>
      <Input id="email" type="email" placeholder="you@example.com" />
    </div>
  ),
}

export const Disabled: Story = {
  args: { placeholder: '編集不可', disabled: true },
}

export const WithIcon: Story = {
  render: () => (
    <div className="relative">
      <Search className="text-secondary-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
      <Input className="pl-9" placeholder="検索..." />
    </div>
  ),
}

export const File: Story = {
  render: () => (
    <div className="grid gap-2">
      <Label htmlFor="file">ファイル</Label>
      <Input id="file" type="file" />
    </div>
  ),
}

export const Invalid: Story = {
  render: () => (
    <div className="grid gap-2">
      <Label htmlFor="email-invalid">メールアドレス</Label>
      <Input id="email-invalid" type="email" aria-invalid="true" defaultValue="invalid" />
      <p className="text-destructive text-sm">有効なメールアドレスを入力してください</p>
    </div>
  ),
}

// --- Textarea ---

export const TextareaDefault: StoryObj<typeof Textarea> = {
  render: () => (
    <div className="grid gap-2">
      <Label htmlFor="message">メッセージ</Label>
      <Textarea id="message" placeholder="ここに入力..." />
    </div>
  ),
}

export const TextareaDisabled: StoryObj<typeof Textarea> = {
  render: () => <Textarea placeholder="編集不可" disabled />,
}

// --- Form Example ---

export const FormExample: Story = {
  render: () => (
    <div className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor="form-name">名前</Label>
        <Input id="form-name" placeholder="松尾 太郎" />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="form-email">メールアドレス</Label>
        <div className="relative">
          <Mail className="text-secondary-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
          <Input id="form-email" type="email" className="pl-9" placeholder="you@example.com" />
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="form-bio">自己紹介</Label>
        <Textarea id="form-bio" placeholder="自己紹介を入力..." />
      </div>
    </div>
  ),
}
