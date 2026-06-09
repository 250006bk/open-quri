import type { Meta, StoryObj } from '@storybook/react-vite'
import { ChatSuggestions, ChatSuggestion } from '@/components/ui/chat-suggestion'

const meta = {
  title: 'UI/ChatSuggestion',
  component: ChatSuggestion,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="mx-auto max-w-2xl">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ChatSuggestion>

export default meta
type Story = StoryObj<typeof meta>

// --- Default (Multiple) ---

export const Default: Story = {
  render: () => (
    <ChatSuggestions>
      <ChatSuggestion>逆伝播法について教えて</ChatSuggestion>
      <ChatSuggestion>勾配降下法とは？</ChatSuggestion>
      <ChatSuggestion>活性化関数の種類</ChatSuggestion>
      <ChatSuggestion>過学習を防ぐ方法</ChatSuggestion>
    </ChatSuggestions>
  ),
}

// --- Small ---

export const Small: Story = {
  render: () => (
    <ChatSuggestions>
      <ChatSuggestion size="sm">逆伝播法について教えて</ChatSuggestion>
      <ChatSuggestion size="sm">勾配降下法とは？</ChatSuggestion>
      <ChatSuggestion size="sm">活性化関数の種類</ChatSuggestion>
      <ChatSuggestion size="sm">過学習を防ぐ方法</ChatSuggestion>
    </ChatSuggestions>
  ),
}

// --- Single ---

export const SingleSuggestion: Story = {
  args: {
    children: '逆伝播法について教えて',
  },
}
