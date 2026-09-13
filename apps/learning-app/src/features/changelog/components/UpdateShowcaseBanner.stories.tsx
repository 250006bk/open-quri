import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { AppLayout } from '@/components/layout/AppLayout'
import { UpdateShowcaseBanner } from './UpdateShowcaseBanner'

const SHORT_TITLE = 'PDF教材内のリンクをクリックして開けるようになりました'
const LONG_TITLE = '演習ノートブックをGoogle Colabで開いて実行できるようになりました'

function AppWithBanner({ title, sidebarOpen }: { title: string; sidebarOpen: boolean }) {
  const [dismissed, setDismissed] = useState(false)

  return (
    <AppLayout
      sidebarOpen={sidebarOpen}
      onToggleSidebar={() => {}}
      renderHomeLink={(props) => <a href="/" {...props} />}
      courses={[
        {
          slug: 'llm-2026s',
          title: 'LLM講座 2026 Spring',
          lectures: [
            { slug: 'lecture-01', title: '第1回: LLMの概要と歴史' },
            { slug: 'lecture-02', title: '第2回: Transformer アーキテクチャ' },
          ],
        },
      ]}
      activeCourseSlug="llm-2026s"
      recentChats={[
        { id: '1', title: 'Attention機構の直感的な理解' },
        { id: '2', title: 'バッチ正規化の効果' },
      ]}
      user={{ email: 'tanaka@example.com' }}
      theme="light"
    >
      <div className="flex h-full items-center justify-center">
        <p className="text-muted-foreground">メインコンテンツ領域</p>
      </div>
      {!dismissed && (
        <UpdateShowcaseBanner
          title={title}
          onOpen={() => {}}
          onDismiss={() => setDismissed(true)}
        />
      )}
    </AppLayout>
  )
}

const meta = {
  title: 'Components/changelog/UpdateShowcaseBanner',
  component: UpdateShowcaseBanner,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof UpdateShowcaseBanner>

export default meta
type Story = StoryObj<typeof meta>

/**
 * デスクトップのアプリ上に表示され、背後も操作できる通常状態。
 *
 * @summary アプリに重なった通常の表示（デスクトップ）
 */
export const InApp: Story = {
  globals: { viewport: { value: 'desktop' } },
  render: () => <AppWithBanner title={SHORT_TITLE} sidebarOpen={true} />,
}

/**
 * 閉じる ✕ が出ている状態。普段はバナーにカーソルを乗せたときだけ現れる
 * （カーソルを持たないタッチ端末では常に出る）。
 *
 * @summary ✕ が出た状態
 */
export const Dismissible: Story = {
  globals: { viewport: { value: 'desktop' } },
  render: () => <AppWithBanner title={SHORT_TITLE} sidebarOpen={true} />,
  decorators: [
    (Story) => (
      <>
        {/* CSS の :hover は play 関数から作れないので、この story では出しっぱなしにする */}
        <style>{`[data-slot="showcase-dismiss"] { opacity: 1 }`}</style>
        <Story />
      </>
    ),
  ],
}

/**
 * 題名が長いアップデートの場合。2 行を超える分は省略記号で切るので、伸びるのは 1 行ぶんまで。
 *
 * @summary 題名が 2 行に収まらない場合
 */
export const LongTitle: Story = {
  globals: { viewport: { value: 'desktop' } },
  render: () => <AppWithBanner title={LONG_TITLE} sidebarOpen={true} />,
}

/**
 * スマートフォン幅での表示。画面左下に出て、画面幅から左右 16px を引いた幅まで縮む。
 * サイドバーを開いた状態は対象外（`UpdateShowcase` 側でバナーが隠れる）。
 *
 * @summary スマートフォン幅（サイドバーを閉じているとき）
 */
export const Mobile: Story = {
  globals: { viewport: { value: 'iphonePro' } },
  render: () => <AppWithBanner title={LONG_TITLE} sidebarOpen={false} />,
}
