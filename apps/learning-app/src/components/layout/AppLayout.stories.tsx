import { useState } from 'react'
import { Provider as DirectionProvider } from '@radix-ui/react-direction'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { AppLayout } from './AppLayout'
import type {
  SidebarCourse,
  SidebarChat,
  SidebarInstructorQuestion,
  SidebarUser,
} from './AppLayout'

const meta = {
  title: 'Components/layout/AppLayout',
  component: AppLayout,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof AppLayout>

export default meta
type Story = StoryObj<typeof meta>

const mockCourses: SidebarCourse[] = [
  {
    slug: 'llm-2026s',
    title: 'LLM講座 2026 Spring',
    lectures: [
      { slug: 'lecture-01', title: '第1回: LLMの概要と歴史' },
      { slug: 'lecture-02', title: '第2回: Transformer アーキテクチャ' },
      { slug: 'lecture-03', title: '第3回: ニューラルネットワーク入門' },
    ],
  },
]

const mockChats: SidebarChat[] = [
  { id: '1', title: 'Attention機構の直感的な理解' },
  { id: '2', title: 'バッチ正規化の効果' },
  { id: '3', title: '確率分布の復習' },
]

// インボックスは回答が届いた（answered）質問のみ。未読は常に表示し、既読は折りたたみに隠す。
const mockInstructorQuestions: SidebarInstructorQuestion[] = [
  {
    id: 'esc-1',
    question: 'Attention機構について教えてください',
    status: 'answered',
    unread: true,
  },
  {
    id: 'esc-2',
    question: '誤差逆伝播の導出がよく分かりません',
    status: 'answered',
    unread: false,
  },
  {
    id: 'esc-3',
    question: '正則化の使い分けを知りたいです',
    status: 'answered',
    unread: false,
  },
]

const mockUser: SidebarUser = { email: 'tanaka@example.com' }

function InteractiveAppLayout({
  defaultOpen = true,
  instructorQuestions,
  renameable = false,
  courses = mockCourses,
  activeCourseSlug = 'llm-2026s',
  direction = 'ltr',
}: {
  defaultOpen?: boolean
  instructorQuestions?: SidebarInstructorQuestion[]
  renameable?: boolean
  courses?: SidebarCourse[]
  activeCourseSlug?: string
  direction?: 'ltr' | 'rtl'
}) {
  const [sidebarOpen, setSidebarOpen] = useState(defaultOpen)
  const [recentChats, setRecentChats] = useState(mockChats)
  return (
    <DirectionProvider dir={direction}>
      <div dir={direction} className="contents">
        <AppLayout
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          renderHomeLink={(props) => <a href="/" {...props} />}
          courses={courses}
          activeCourseSlug={activeCourseSlug}
          recentChats={recentChats}
          onRenameChat={
            renameable
              ? (id, title) =>
                  setRecentChats((prev) => prev.map((c) => (c.id === id ? { ...c, title } : c)))
              : undefined
          }
          instructorQuestions={instructorQuestions}
          user={mockUser}
          theme="light"
        >
          <div className="flex h-full items-center justify-center">
            <p className="text-muted-foreground">メインコンテンツ領域</p>
          </div>
        </AppLayout>
      </div>
    </DirectionProvider>
  )
}

export const SidebarOpen: Story = {
  render: () => <InteractiveAppLayout defaultOpen={true} />,
}

/** コース名と講義名の Arabic 翻訳はナビゲーション内でも右から左に表示される。 */
export const LocalizedCourseTitles: Story = {
  globals: { locale: 'en' },
  render: () => (
    <InteractiveAppLayout
      activeCourseSlug="localized"
      courses={[
        {
          slug: 'localized',
          title: 'Quri: مقدمة في النماذج اللغوية',
          titleLocale: 'ar',
          lectures: [
            { slug: 'lecture-01', title: '2026: أساسيات النماذج اللغوية', titleLocale: 'ar' },
          ],
        },
      ]}
    />
  ),
}

export const SidebarClosed: Story = {
  render: () => <InteractiveAppLayout defaultOpen={false} />,
}

/** ナビゲーションが開始側へ移り、サイドバー階層も右から読む状態。 */
export const RightToLeft: Story = {
  render: () => <InteractiveAppLayout direction="rtl" />,
}

/** モバイル幅のRTLでメニューの右配置と、閉じた後のトリガーへのフォーカス復帰を確認する。 */
export const MobileRightToLeft: Story = {
  globals: { viewport: { value: 'iphoneSE' } },
  render: () => <InteractiveAppLayout direction="rtl" defaultOpen={false} />,
  play: async ({ canvas, canvasElement }) => {
    const trigger = canvas.getByRole('button', { name: 'メニュー' })
    await userEvent.click(trigger)
    const portal = within(canvasElement.ownerDocument.body)
    await expect(portal.getByRole('dialog')).toHaveAttribute('dir', 'rtl')
    await expect(portal.getByRole('button', { name: 'LLM講座 2026 Spring' })).toBeVisible()
    await userEvent.keyboard('{Escape}')
    await expect(trigger).toHaveFocus()
  },
}

/**
 * モバイル幅（iPhone SE）でサイドバーを開いた状態。<lg ではサイドバーが overlay（Radix モーダル）
 * として表示され、背後はスクロールロック / focus trap される。下端・左端の safe-area 適用後に
 * 見切れが無いこと、メニューボタンが 44px タップ領域になることの確認用。
 *
 * Canvas + viewport ツールバーで iPhone 幅にして確認する（autodocs はデスクトップ幅で描画されるため
 * overlay 化は再現しない）。
 *
 * @summary <lg でサイドバーが overlay 化する挙動の確認用（iPhone 幅）
 */
export const MobileSidebarOpen: Story = {
  globals: { viewport: { value: 'iphoneSE' } },
  render: () => <InteractiveAppLayout defaultOpen={true} />,
}

/**
 * サイドバーに「講師への質問」セクションを出した状態。スレッド横断で回答が届いた質問を
 * 一覧化し、どのスレッドにあるか分からなくなる問題を解消する。未読（新着回答）の質問は
 * 常に表示し、末尾の未読ドットで示す。既読の質問はデフォルトでは隠し、「すべて見る」を押すと
 * その場で展開、最下部の「折りたたむ」で戻す（既読が常時縦幅を食わない）。各項目は質問元
 * スレッドへのショートカットで、アクティブ表示は持たない（実体は「最近のチャット」側が
 * ハイライトされ、二重ハイライトを避ける）。
 *
 * 項目クリックの実体（質問元スレッドへ遷移して詳細パネルを開く）はページ層の責務。ここでは
 * AppLayout の `instructorQuestions` / `onInstructorQuestionClick` の描画のみを確認する。
 *
 * @summary サイドバーの「講師への質問」一覧（未読は常時表示・既読は折りたたみ・ショートカット）の表示確認
 */
export const WithInstructorQuestions: Story = {
  render: () => (
    <InteractiveAppLayout defaultOpen={true} instructorQuestions={mockInstructorQuestions} />
  ),
}

/**
 * 未読が無い状態。未読項目が無いときは、セクションに「すべて見る」だけが出る（既読は
 * デフォルトで隠れ、押すと展開）。未読を常時表示しつつ既読が縦幅を食わないことの確認用。
 *
 * @summary 未読なし時（「すべて見る」のみ）の表示確認
 */
export const WithReadInstructorQuestionsOnly: Story = {
  render: () => (
    <InteractiveAppLayout
      defaultOpen={true}
      instructorQuestions={mockInstructorQuestions.map((q) => ({ ...q, unread: false }))}
    />
  ),
}

const mockCoursesWithClosed: SidebarCourse[] = [
  ...mockCourses,
  {
    slug: 'nlp-2025f',
    title: '自然言語処理 2025 Fall',
    closed: true,
    lectures: [{ slug: 'lecture-01', title: '第1回: 形態素解析' }],
  },
]

/**
 * 提供終了したコースがある状態。通常の「受講中のコース」から外し、折りたたみの
 * 「提供終了したコース」に入れる。既定は折りたたみ。見出しは chevron → 文字の順で、
 * chevron の左端が他のセクション見出しの文字の左端に揃う。
 *
 * @summary 「提供終了したコース」の折りたたみ領域（既定は閉）
 */
export const WithClosedCourses: Story = {
  render: () => <InteractiveAppLayout courses={mockCoursesWithClosed} />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: /提供終了したコース/ })).toHaveAttribute(
      'aria-expanded',
      'false'
    )
    await expect(canvas.queryByRole('button', { name: '自然言語処理 2025 Fall' })).toBeNull()
  },
}

/**
 * 「提供終了したコース」を開いた状態。終了コースの行は見出しの文字の開始位置より右から始まり、
 * 他のセクションでコースの下に講義が入るのと同じ段差（縦線つき）で並ぶ。
 *
 * @summary 「提供終了したコース」を展開した状態
 */
export const ClosedCoursesExpanded: Story = {
  render: () => <InteractiveAppLayout courses={mockCoursesWithClosed} />,
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: /提供終了したコース/ }))
    await expect(canvas.getByRole('button', { name: '自然言語処理 2025 Fall' })).toBeVisible()
  },
}

/**
 * 表示中のコースが提供終了のとき。現在地が隠れないよう、折りたたみ領域を開いた状態で始める。
 *
 * @summary 終了コースを表示中は折りたたみ領域が開く
 */
export const ClosedCourseActive: Story = {
  render: () => (
    <InteractiveAppLayout courses={mockCoursesWithClosed} activeCourseSlug="nlp-2025f" />
  ),
}

export const RenameChat: Story = {
  render: () => <InteractiveAppLayout renameable />,
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getAllByRole('button', { name: /その他の操作/ })[0])
    await userEvent.click(within(document.body).getByRole('menuitem', { name: '名前を変更' }))
    const input = canvas.getByRole('textbox', { name: /の名前を変更$/ })
    await expect(input).toHaveStyle({ boxShadow: 'none' })
    await expect(input).toHaveClass('selection:bg-muted-foreground/25', 'selection:text-foreground')
    await userEvent.clear(input)
    await userEvent.type(input, 'Attentionの復習{enter}')
    const titleButton = canvas.getByRole('button', { name: 'Attentionの復習' })
    await waitFor(() => expect(titleButton).toHaveFocus())
    await expect(titleButton).toHaveStyle({ outlineStyle: 'none', textDecorationLine: 'none' })
  },
}
