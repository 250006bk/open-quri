import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, within } from 'storybook/test'
import { Provider as DirectionProvider } from '@radix-ui/react-direction'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from '@/components/ui/dropdown-menu'
import {
  DropdownMenu as PublicDropdownMenu,
  DropdownMenuContent as PublicDropdownMenuContent,
  DropdownMenuItem as PublicDropdownMenuItem,
  DropdownMenuShortcut as PublicDropdownMenuShortcut,
  DropdownMenuSub as PublicDropdownMenuSub,
  DropdownMenuSubContent as PublicDropdownMenuSubContent,
  DropdownMenuSubTrigger as PublicDropdownMenuSubTrigger,
  DropdownMenuTrigger as PublicDropdownMenuTrigger,
} from '@quri/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import {
  CircleUser,
  ChevronDown,
  LogOut,
  Settings,
  User,
  CreditCard,
  Keyboard,
  Mail,
  MessageSquare,
  Plus,
  UserPlus,
} from 'lucide-react'

const meta = {
  title: 'Components/ui/DropdownMenu',
  component: DropdownMenu,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
} satisfies Meta<typeof DropdownMenu>

export default meta
type Story = StoryObj<typeof meta>

// --- Basic ---

export const Default: Story = {
  render: () => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">メニューを開く</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-48">
        <DropdownMenuItem>
          <User className="size-4" />
          プロフィール
        </DropdownMenuItem>
        <DropdownMenuItem>
          <Settings className="size-4" />
          設定
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem>
          <LogOut className="size-4" />
          ログアウト
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
}

// --- Use Case: User Menu (AppHeader style) ---

export const UserMenu: Story = {
  render: () => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex items-center gap-1.5 rounded-full border border-border glass px-2.5 py-2 text-xs text-secondary-foreground hover:text-foreground transition-colors">
          <CircleUser className="size-3.5" />
          <span>山田 太郎</span>
          <ChevronDown className="size-2.5" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuItem className="text-xs">
          <LogOut className="size-3.5" />
          ログアウト
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
}

// --- With Groups and Labels ---

export const WithGroups: Story = {
  render: () => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">アカウント</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56">
        <DropdownMenuLabel>マイアカウント</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem>
            <User className="size-4" />
            プロフィール
          </DropdownMenuItem>
          <DropdownMenuItem>
            <CreditCard className="size-4" />
            請求
          </DropdownMenuItem>
          <DropdownMenuItem>
            <Settings className="size-4" />
            設定
          </DropdownMenuItem>
          <DropdownMenuItem>
            <Keyboard className="size-4" />
            ショートカット
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem>
            <UserPlus className="size-4" />
            メンバーを招待
          </DropdownMenuItem>
          <DropdownMenuItem>
            <Plus className="size-4" />
            新しいチーム
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem>
          <Mail className="size-4" />
          サポート
        </DropdownMenuItem>
        <DropdownMenuItem>
          <MessageSquare className="size-4" />
          フィードバック
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem>
          <LogOut className="size-4" />
          ログアウト
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
}

// --- Destructive Variant ---

export const Destructive: Story = {
  render: () => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">操作</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-48">
        <DropdownMenuItem>
          <Settings className="size-4" />
          設定を編集
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive">
          <LogOut className="size-4" />
          アカウント削除
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
}

type PlayContext = Parameters<NonNullable<Story['play']>>[0]

const openRightToLeftSubTrigger = async ({ canvas, canvasElement }: PlayContext) => {
  await userEvent.click(canvas.getByRole('button', { name: 'القائمة' }))
  await userEvent.keyboard('{ArrowDown}{ArrowDown}')
  return within(canvasElement.ownerDocument.body).getByRole('menuitem', { name: 'المزيد' })
}

const expectArrowMirrored = async (subTrigger: HTMLElement) => {
  const icon = subTrigger.querySelector('svg')!
  const window = subTrigger.ownerDocument.defaultView!
  const style = window.getComputedStyle(icon)
  await expect(style.scale).toBe('-1 1')
  await expect(Number.parseFloat(style.marginInlineStart)).toBeGreaterThan(0)
  await expect(icon.getBoundingClientRect().left).toBeLessThan(
    subTrigger.getBoundingClientRect().left + subTrigger.getBoundingClientRect().width / 2
  )
}

/** RTL 画面のメニューとサブメニューを確認する例。 */
export const RightToLeft: Story = {
  render: () => (
    <DirectionProvider dir="rtl">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline">القائمة</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>العنصر الأول</DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>المزيد</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuItem>إجراء فرعي</DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>
    </DirectionProvider>
  ),
  play: async ({ canvas, canvasElement }) => {
    const subTrigger = await openRightToLeftSubTrigger({ canvas, canvasElement })
    await expectArrowMirrored(subTrigger)

    const body = within(canvasElement.ownerDocument.body)
    await userEvent.keyboard('{ArrowLeft}')
    const menus = body.getAllByRole('menu')
    await expect(menus[1]).toHaveAttribute('data-side', 'left')
  },
}

/** `@quri/ui` の DropdownMenu でも、RTL でサブメニューの矢印が左を向き左端に寄ることを確認する例。 */
export const PublicRightToLeft: Story = {
  render: () => (
    <DirectionProvider dir="rtl">
      <PublicDropdownMenu>
        <PublicDropdownMenuTrigger asChild>
          <Button variant="outline">القائمة</Button>
        </PublicDropdownMenuTrigger>
        <PublicDropdownMenuContent>
          <PublicDropdownMenuItem>العنصر الأول</PublicDropdownMenuItem>
          <PublicDropdownMenuSub>
            <PublicDropdownMenuSubTrigger>المزيد</PublicDropdownMenuSubTrigger>
            <PublicDropdownMenuSubContent>
              <PublicDropdownMenuItem>إجراء فرعي</PublicDropdownMenuItem>
            </PublicDropdownMenuSubContent>
          </PublicDropdownMenuSub>
        </PublicDropdownMenuContent>
      </PublicDropdownMenu>
    </DirectionProvider>
  ),
  play: async (context) => {
    await expectArrowMirrored(await openRightToLeftSubTrigger(context))
  },
}

const expectShortcutAtLeftEdge: Story['play'] = async ({ canvas, canvasElement }) => {
  await userEvent.click(canvas.getByRole('button', { name: 'القائمة' }))
  const item = within(canvasElement.ownerDocument.body).getByRole('menuitem', { name: /نسخ/ })
  const shortcut = within(item).getByText('⌘C')
  const paddingLeft = Number.parseFloat(
    item.ownerDocument.defaultView!.getComputedStyle(item).paddingLeft
  )
  await expect(
    shortcut.getBoundingClientRect().left - item.getBoundingClientRect().left
  ).toBeCloseTo(paddingLeft, 0)
}

/** RTL 画面では、ショートカットを項目の左端に寄せる例。 */
export const RightToLeftShortcut: Story = {
  render: () => (
    <DirectionProvider dir="rtl">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline">القائمة</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-56">
          <DropdownMenuItem>
            نسخ
            <DropdownMenuShortcut>⌘C</DropdownMenuShortcut>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </DirectionProvider>
  ),
  play: expectShortcutAtLeftEdge,
}

/** `@quri/ui` の DropdownMenu でも、RTL ではショートカットを項目の左端に寄せる例。 */
export const PublicRightToLeftShortcut: Story = {
  render: () => (
    <DirectionProvider dir="rtl">
      <PublicDropdownMenu>
        <PublicDropdownMenuTrigger asChild>
          <Button variant="outline">القائمة</Button>
        </PublicDropdownMenuTrigger>
        <PublicDropdownMenuContent className="w-56">
          <PublicDropdownMenuItem>
            نسخ
            <PublicDropdownMenuShortcut>⌘C</PublicDropdownMenuShortcut>
          </PublicDropdownMenuItem>
        </PublicDropdownMenuContent>
      </PublicDropdownMenu>
    </DirectionProvider>
  ),
  play: expectShortcutAtLeftEdge,
}
