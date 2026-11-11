import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent } from 'storybook/test'
import { ChatMarkdown } from '@/components/ui/chat-markdown'

const meta = {
  title: 'Components/ui/ChatMarkdown',
  component: ChatMarkdown,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
} satisfies Meta<typeof ChatMarkdown>

export default meta
type Story = StoryObj<typeof MixedDirectionListsStory>

const listCases = [
  { title: '空行のない箇条書き', markdown: '- عنصر عربي\n- English item' },
  { title: '段落を含む箇条書き', markdown: '- عنصر عربي\n\n- English item' },
  { title: '英語から始まる箇条書き', markdown: '- English item\n\n- عنصر عربي' },
  { title: '空行のない番号付きリスト', markdown: '1. عنصر عربي\n2. English item' },
  { title: '段落を含む番号付きリスト', markdown: '1. عنصر عربي\n\n2. English item' },
  {
    title: '言語の異なる入れ子リスト',
    markdown: '- عنصر عربي\n  - English nested item\n- English item\n  - عنصر متداخل',
  },
  {
    title: '同じ項目の異なる言語の段落',
    markdown: '- English paragraph\n\n  فقرة عربية لاحقة',
    itemDirections: ['ltr'],
    paragraphDirections: ['ltr', 'rtl'],
  },
  {
    title: 'アラビア語の見出しだけの項目',
    markdown: '-\n  ### عنوان عربي',
    itemDirections: ['rtl'],
    headingDirections: ['rtl'],
  },
]

function MixedDirectionListsStory() {
  const [direction, setDirection] = useState<'ltr' | 'rtl'>('ltr')
  return (
    <div dir={direction} className="mx-auto max-w-2xl space-y-6">
      <div className="flex gap-2">
        <button type="button" onClick={() => setDirection('ltr')}>
          LTR
        </button>
        <button type="button" onClick={() => setDirection('rtl')}>
          RTL
        </button>
      </div>
      {listCases.map(({ title, markdown }) => (
        <section key={title} aria-label={title}>
          <h2>{title}</h2>
          <div className="chat-markdown">
            <ChatMarkdown>{markdown}</ChatMarkdown>
          </div>
        </section>
      ))}
    </div>
  )
}

/** UI 言語や最初の項目に左右されず、各項目の本文とマーカーを同じ方向で読む。 */
export const MixedDirectionLists: Story = {
  render: () => <MixedDirectionListsStory />,
  play: async ({ canvas, canvasElement }) => {
    const window = canvasElement.ownerDocument.defaultView!
    for (const direction of ['LTR', 'RTL']) {
      await userEvent.click(canvas.getByRole('button', { name: direction }))
      for (const { title, itemDirections, paragraphDirections, headingDirections } of listCases) {
        const section = canvas.getByRole('region', { name: title })
        for (const [itemIndex, item] of [...section.querySelectorAll('li')].entries()) {
          const ownText = [...item.childNodes]
            .filter((child) => !(child instanceof window.HTMLElement && child.matches('ul, ol')))
            .map((child) => child.textContent)
            .join('')
            .trim()
          const expectedDirection =
            itemDirections?.[itemIndex] ?? (ownText.startsWith('English') ? 'ltr' : 'rtl')
          await expect(window.getComputedStyle(item).direction).toBe(expectedDirection)
          const paragraphs = item.querySelectorAll(':scope > p')
          for (const [paragraphIndex, paragraph] of [...paragraphs].entries()) {
            const paragraphDirection = paragraphDirections?.[paragraphIndex] ?? expectedDirection
            await expect(window.getComputedStyle(paragraph).direction).toBe(paragraphDirection)
          }
          const headings = item.querySelectorAll(
            ':scope > h1, :scope > h2, :scope > h3, :scope > h4, :scope > h5, :scope > h6'
          )
          for (const [headingIndex, heading] of [...headings].entries()) {
            const headingDirection = headingDirections?.[headingIndex] ?? expectedDirection
            await expect(window.getComputedStyle(heading).direction).toBe(headingDirection)
          }
          const itemRect = item.getBoundingClientRect()
          const listRect = item.parentElement!.getBoundingClientRect()
          const markerSpace =
            expectedDirection === 'rtl'
              ? listRect.right - itemRect.right
              : itemRect.left - listRect.left
          await expect(markerSpace).toBeGreaterThanOrEqual(20)
        }
      }
    }
  },
}
