import { type ReactNode, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n/messages'
import {
  BookOpen,
  PanelLeftClose,
  PanelLeft,
  Plus,
  Rocket,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  CircleUser,
  CircleCheck,
  Clock,
  Settings,
  Sun,
  Moon,
  LogOut,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { EditableChatList } from '@/components/ui/editable-chat-list'
import { OverlayPanel } from '@/components/ui/overlay-panel'
import { useIsDesktop } from '@/lib/useMediaQuery'
import { getContentLocaleAttributes } from '@/lib/content-locale'

// --- 型定義 ---

export type SidebarLecture = {
  slug: string
  title: string
  /** API が選んだタイトル翻訳の locale。省略時は本文方向を自動判定する。 */
  titleLocale?: string
}

export type SidebarCourse = {
  slug: string
  title: string
  /** API が選んだタイトル翻訳の locale。省略時は本文方向を自動判定する。 */
  titleLocale?: string
  lectures?: SidebarLecture[]
  /** 提供終了済み。「提供終了したコース」の折りたたみ領域に表示する */
  closed?: boolean
}

export type SidebarChat = {
  id: string
  title: string
}

export type SidebarInstructorQuestion = {
  id: string
  /** 講師に送った質問文（一覧ではプレビュー表示） */
  question: string
  /** open=回答待ち / answered=回答済み */
  status: 'open' | 'answered'
  /** 回答済みだがまだ詳細を見ていない（新着回答）。未読ドットを出す。 */
  unread?: boolean
}

export type SidebarUser = {
  email: string
}

interface AppLayoutProps {
  /** サイドバーの開閉状態 */
  sidebarOpen: boolean
  /** サイドバー開閉トグル */
  onToggleSidebar: () => void
  /** メインコンテンツ領域 */
  children: ReactNode

  // --- サイドバーデータ ---
  /** 受講中のコース */
  courses?: SidebarCourse[]
  /** 現在選択中のコーススラッグ */
  activeCourseSlug?: string
  /** 現在選択中の講義スラッグ */
  activeLectureSlug?: string
  /** 最近のチャット */
  recentChats?: SidebarChat[]
  /** 現在選択中のチャットID */
  activeChatId?: string
  /** 講師への質問の一覧。スレッド横断で表示する。 */
  instructorQuestions?: SidebarInstructorQuestion[]
  /** ロードマップ・更新履歴ページを表示中か */
  activeChangelog?: boolean
  /** 未読のアップデート通知があるか */
  hasUnreadChangelogNotification?: boolean
  /** ユーザー情報 */
  user?: SidebarUser
  /** 現在のテーマ */
  theme?: 'light' | 'dark'

  // --- サイドバーコールバック ---
  renderHomeLink?: (props: {
    children: ReactNode
    className: string
    'aria-label': string
  }) => ReactNode
  onNewChat?: () => void
  onChangelogClick?: () => void
  onCourseClick?: (slug: string) => void
  onLectureClick?: (courseSlug: string, lectureSlug: string) => void
  onChatClick?: (id: string) => void
  onRenameChat?: (id: string, title: string) => void | Promise<void>
  /** 講師への質問の項目クリック（詳細パネルを開く） */
  onInstructorQuestionClick?: (id: string) => void
  onSettings?: () => void
  onToggleTheme?: () => void
  onLogout?: () => void
}

// --- サイドバー内部コンポーネント ---

function SidebarSection({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mt-6">
      <div className="px-3 text-xs font-medium text-muted-foreground">{label}</div>
      <div className="mt-1 flex flex-col gap-0.5">{children}</div>
    </div>
  )
}

function CourseTree({
  course,
  activeCourseSlug,
  activeLectureSlug,
  onCourseClick,
  onLectureClick,
}: {
  course: SidebarCourse
  activeCourseSlug?: string
  activeLectureSlug?: string
  onCourseClick?: (slug: string) => void
  onLectureClick?: (courseSlug: string, lectureSlug: string) => void
}) {
  const t = useTranslation()
  const isActiveCourse = course.slug === activeCourseSlug
  const hasLectures = course.lectures && course.lectures.length > 0
  const [expanded, setExpanded] = useState(isActiveCourse)

  const handleCourseClick = () => {
    setExpanded(true)
    onCourseClick?.(course.slug)
  }

  return (
    <div>
      <div className="flex items-center">
        {/* 展開トグル */}
        {hasLectures ? (
          <button
            onClick={() => setExpanded(!expanded)}
            className="shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground"
            aria-label={expanded ? t('nav_collapse') : t('nav_expand')}
          >
            <ChevronRight
              className={cn(
                'size-3 transition-transform rtl:-scale-x-100',
                expanded && 'rotate-90 rtl:-rotate-90'
              )}
            />
          </button>
        ) : (
          <span className="w-5" />
        )}
        <button
          onClick={handleCourseClick}
          className={cn(
            'flex min-w-0 flex-1 items-center rounded-lg px-2 py-1.5 text-start text-sm transition-colors',
            isActiveCourse && !activeLectureSlug
              ? 'bg-muted font-medium text-foreground'
              : 'text-secondary-foreground hover:bg-muted'
          )}
        >
          <span className="truncate" {...getContentLocaleAttributes(course.titleLocale)}>
            {course.title}
          </span>
        </button>
      </div>

      {/* 講義一覧 */}
      {expanded && hasLectures && (
        <div className="ms-[9px] flex flex-col gap-0.5 border-s border-border ps-[15px]">
          {course.lectures!.map((lecture) => (
            <button
              key={lecture.slug}
              onClick={() => onLectureClick?.(course.slug, lecture.slug)}
              className={cn(
                'flex items-center rounded-lg px-2 py-1.5 text-start text-sm transition-colors',
                lecture.slug === activeLectureSlug && isActiveCourse
                  ? 'bg-muted font-medium text-foreground'
                  : 'text-secondary-foreground hover:bg-muted'
              )}
            >
              <span className="truncate" {...getContentLocaleAttributes(lecture.titleLocale)}>
                {lecture.title}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * 提供終了したコースの折りたたみ領域。通常の一覧から外しつつ、履歴へ辿れるようにする。
 * 表示中のコースが終了コースのときは、現在地が隠れないよう開いた状態で始める。
 */
function ClosedCourses({
  courses,
  activeCourseSlug,
  activeLectureSlug,
  onCourseClick,
  onLectureClick,
}: {
  courses: SidebarCourse[]
  activeCourseSlug?: string
  activeLectureSlug?: string
  onCourseClick?: (slug: string) => void
  onLectureClick?: (courseSlug: string, lectureSlug: string) => void
}) {
  const t = useTranslation()
  const containsActive = courses.some((c) => c.slug === activeCourseSlug)
  const [expanded, setExpanded] = useState(containsActive)
  // AppLayout は画面遷移で再マウントされないため、初期値だけでは、ホームの折りたたみ領域から
  // 終了コースを開いたときに現在地が隠れたままになる。表示中のコースが変わったら開く。
  const [prevActiveCourseSlug, setPrevActiveCourseSlug] = useState(activeCourseSlug)
  if (prevActiveCourseSlug !== activeCourseSlug) {
    setPrevActiveCourseSlug(activeCourseSlug)
    if (containsActive) setExpanded(true)
  }

  return (
    <div className="mt-6">
      <button
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
        className="flex w-full items-center gap-1 rounded-lg px-3 py-1 text-start text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        {/* chevron の左端を他のセクション見出しの文字の左端（px-3）に揃え、文字はその右に続ける */}
        <ChevronRight
          className={cn(
            'size-3 shrink-0 transition-transform rtl:-scale-x-100',
            expanded && 'rotate-90 rtl:-rotate-90'
          )}
        />
        {t('nav_closed_courses')}
      </button>
      {expanded && (
        // コースの下に講義が入るのと同じ段差（縦線つき）で、見出しの配下であることを示す。
        // コース行の文字は見出しの文字の開始位置より右から始まる
        <div className="mt-1 ms-[9px] flex flex-col gap-0.5 border-s border-border ps-[15px]">
          {courses.map((course) => (
            <CourseTree
              key={course.slug}
              course={course}
              activeCourseSlug={activeCourseSlug}
              activeLectureSlug={activeLectureSlug}
              onCourseClick={onCourseClick}
              onLectureClick={onLectureClick}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function InstructorQuestionListItem({
  instructorQuestion,
  onClick,
}: {
  instructorQuestion: SidebarInstructorQuestion
  onClick?: (id: string) => void
}) {
  const t = useTranslation()
  const answered = instructorQuestion.status === 'answered'
  const StatusIcon = answered ? CircleCheck : Clock
  return (
    // 質問元スレッドへのショートカット。実体は「最近のチャット」側がアクティブ表示されるため、
    // ここではアクティブ表示を持たせず、二重ハイライトによる混乱を避ける。
    <button
      onClick={() => onClick?.(instructorQuestion.id)}
      className={cn(
        'flex items-center gap-1.5 rounded-lg px-3 py-2 text-start text-sm transition-colors hover:bg-muted',
        instructorQuestion.unread ? 'font-medium text-foreground' : 'text-secondary-foreground'
      )}
    >
      <StatusIcon
        className={cn('size-3.5 shrink-0', answered ? 'text-primary' : 'text-muted-foreground')}
        aria-label={
          answered
            ? t('chat_instructor_question_panel_answered')
            : t('chat_instructor_question_panel_waiting')
        }
      />
      <span className="truncate">{instructorQuestion.question}</span>
      {instructorQuestion.unread && (
        <span
          aria-label={t('nav_instructor_question_unread')}
          className="ms-auto size-2 shrink-0 rounded-full bg-unread"
        />
      )}
    </button>
  )
}

/**
 * 講師への質問インボックス。未読は常に表示し、既読はデフォルトで隠す。折りたたみ時は
 * 「すべて見る」だけを出し、開くとそのボタンは消えて既読が並び、最下部に「折りたたむ」を出す。
 * これにより既読が常時縦幅を食わない。各項目は質問元スレッドへのショートカットで、
 * アクティブ表示は持たない（実体は「最近のチャット」側でハイライトされる）。
 */
function InstructorQuestionInbox({
  instructorQuestions,
  onInstructorQuestionClick,
}: {
  instructorQuestions: SidebarInstructorQuestion[]
  onInstructorQuestionClick?: (id: string) => void
}) {
  const t = useTranslation()
  const unread = instructorQuestions.filter((q) => q.unread)
  const read = instructorQuestions.filter((q) => !q.unread)
  const [readExpanded, setReadExpanded] = useState(false)

  const renderItem = (instructorQuestion: SidebarInstructorQuestion) => (
    <InstructorQuestionListItem
      key={instructorQuestion.id}
      instructorQuestion={instructorQuestion}
      onClick={onInstructorQuestionClick}
    />
  )

  return (
    <SidebarSection label={t('nav_instructor_questions')}>
      {unread.map(renderItem)}
      {read.length > 0 &&
        (readExpanded ? (
          <>
            {read.map(renderItem)}
            {/* 展開時は下部に「折りたたむ」を出す */}
            <button
              onClick={() => setReadExpanded(false)}
              className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-start text-sm text-secondary-foreground transition-colors hover:bg-muted"
            >
              <ChevronUp className="size-3 shrink-0" />
              <span className="truncate">{t('nav_collapse')}</span>
            </button>
          </>
        ) : (
          // 折りたたみ時は「すべて見る」のみ表示し、開くとこのボタンは消える
          <button
            onClick={() => setReadExpanded(true)}
            className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-start text-sm text-secondary-foreground transition-colors hover:bg-muted"
          >
            <ChevronDown className="size-3 shrink-0" />
            <span className="truncate">{t('nav_instructor_questions_see_all')}</span>
          </button>
        ))}
    </SidebarSection>
  )
}

function SidebarNav({
  courses = [],
  activeCourseSlug,
  activeLectureSlug,
  recentChats = [],
  activeChatId,
  instructorQuestions = [],
  onNewChat,
  onCourseClick,
  onLectureClick,
  onChatClick,
  onRenameChat,
  onInstructorQuestionClick,
}: Pick<
  AppLayoutProps,
  | 'courses'
  | 'activeCourseSlug'
  | 'activeLectureSlug'
  | 'recentChats'
  | 'activeChatId'
  | 'instructorQuestions'
  | 'onNewChat'
  | 'onCourseClick'
  | 'onLectureClick'
  | 'onChatClick'
  | 'onRenameChat'
  | 'onInstructorQuestionClick'
>) {
  const activeCourses = courses.filter((c) => !c.closed)
  const closedCourses = courses.filter((c) => c.closed)

  const t = useTranslation()
  return (
    <div className="flex flex-col gap-0.5">
      {/* 新しいチャット */}
      <button
        onClick={onNewChat}
        className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-start text-sm text-secondary-foreground transition-colors hover:bg-muted"
      >
        <Plus className="size-4" />
        {t('nav_new_chat')}
      </button>

      {/* 受講中のコース */}
      {activeCourses.length > 0 && (
        <SidebarSection label={t('nav_enrolled_courses')}>
          {activeCourses.map((course) => (
            <CourseTree
              key={course.slug}
              course={course}
              activeCourseSlug={activeCourseSlug}
              activeLectureSlug={activeLectureSlug}
              onCourseClick={onCourseClick}
              onLectureClick={onLectureClick}
            />
          ))}
        </SidebarSection>
      )}

      {/* 提供終了したコース（折りたたみ） */}
      {closedCourses.length > 0 && (
        <ClosedCourses
          courses={closedCourses}
          activeCourseSlug={activeCourseSlug}
          activeLectureSlug={activeLectureSlug}
          onCourseClick={onCourseClick}
          onLectureClick={onLectureClick}
        />
      )}

      {/* 講師への質問（スレッド横断の一覧）。未読は常に表示し、既読は折りたたみ内に隠す。 */}
      {instructorQuestions.length > 0 && (
        <InstructorQuestionInbox
          instructorQuestions={instructorQuestions}
          onInstructorQuestionClick={onInstructorQuestionClick}
        />
      )}

      {/* 最近のチャット */}
      {recentChats.length > 0 && (
        <SidebarSection label={t('nav_recent_chats')}>
          <EditableChatList
            chats={recentChats}
            activeChatId={activeChatId}
            variant="sidebar"
            onChatClick={onChatClick && ((chat) => onChatClick(chat.id))}
            onRenameChat={onRenameChat && ((chat, title) => onRenameChat(chat.id, title))}
          />
        </SidebarSection>
      )}
    </div>
  )
}

function SidebarUserFooter({
  user,
  theme,
  activeChangelog,
  hasUnreadChangelogNotification,
  onSettings,
  onToggleTheme,
  onChangelogClick,
  onLogout,
}: Pick<
  AppLayoutProps,
  | 'user'
  | 'theme'
  | 'activeChangelog'
  | 'hasUnreadChangelogNotification'
  | 'onSettings'
  | 'onToggleTheme'
  | 'onChangelogClick'
  | 'onLogout'
>) {
  const t = useTranslation()
  if (!user) return null

  return (
    <div className="shrink-0 border-t border-border px-1 py-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="flex w-full items-center gap-1.5 rounded-lg px-3 py-2 text-start transition-colors hover:bg-muted">
            <CircleUser className="size-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <div
                dir="ltr"
                className="truncate text-start text-sm text-secondary-foreground rtl:text-end"
              >
                {user.email}
              </div>
            </div>
            {hasUnreadChangelogNotification && (
              <span
                aria-label={t('nav_updates_unread')}
                className="size-2 shrink-0 rounded-full bg-unread"
              />
            )}
            <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" className="w-56">
          <DropdownMenuItem className="text-xs" onClick={onSettings}>
            <Settings className="size-3.5" />
            {t('common_settings')}
          </DropdownMenuItem>
          <DropdownMenuItem className="text-xs" onClick={onToggleTheme}>
            {theme === 'dark' ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
            {theme === 'dark' ? t('common_theme_light') : t('common_theme_dark')}
          </DropdownMenuItem>
          <DropdownMenuItem
            aria-current={activeChangelog ? 'page' : undefined}
            className="text-xs"
            onClick={onChangelogClick}
          >
            <Rocket className="size-3.5" />
            <span className="min-w-0 flex-1">{t('nav_changelog')}</span>
            {hasUnreadChangelogNotification && (
              <span
                aria-label={t('nav_updates_unread')}
                className="size-2 shrink-0 rounded-full bg-unread"
              />
            )}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="text-xs" onClick={onLogout}>
            <LogOut className="size-3.5" />
            {t('common_logout')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

// --- サイドバーパネル（デスクトップ / モバイル共用） ---

function SidebarPanel({
  onToggleSidebar,
  navProps,
  footerProps,
}: {
  onToggleSidebar: () => void
  navProps: Pick<
    AppLayoutProps,
    | 'courses'
    | 'activeCourseSlug'
    | 'activeLectureSlug'
    | 'recentChats'
    | 'activeChatId'
    | 'instructorQuestions'
    | 'renderHomeLink'
    | 'onNewChat'
    | 'onCourseClick'
    | 'onLectureClick'
    | 'onChatClick'
    | 'onRenameChat'
    | 'onInstructorQuestionClick'
  >
  footerProps: Pick<
    AppLayoutProps,
    | 'user'
    | 'theme'
    | 'activeChangelog'
    | 'hasUnreadChangelogNotification'
    | 'onSettings'
    | 'onToggleTheme'
    | 'onChangelogClick'
    | 'onLogout'
  >
}) {
  const t = useTranslation()
  return (
    <>
      {/* ブランドヘッダー + 折りたたみボタン */}
      <header className="flex h-14 shrink-0 items-center justify-between px-4">
        {navProps.renderHomeLink?.({
          children: (
            <>
              <BookOpen className="size-4 text-foreground" />
              <span className="text-sm font-semibold text-foreground">
                {t('common_brand_name')}
              </span>
            </>
          ),
          className: 'flex items-center gap-1.5 rounded-md transition-colors hover:opacity-70',
          'aria-label': t('nav_home_link_aria'),
        }) ?? (
          <div className="flex items-center gap-1.5">
            <BookOpen className="size-4 text-foreground" />
            <span className="text-sm font-semibold text-foreground">{t('common_brand_name')}</span>
          </div>
        )}
        <button
          onClick={onToggleSidebar}
          className="rounded-md p-1.5 text-muted-foreground transition-colors hover:text-foreground tap-target"
          aria-label={t('nav_sidebar_close')}
        >
          <PanelLeftClose className="size-4 rtl:-scale-x-100" />
        </button>
      </header>

      {/* ナビゲーション（スクロール） */}
      <nav className="flex-1 overflow-y-auto px-1 py-1">
        <SidebarNav {...navProps} />
      </nav>

      {/* ユーザーメニュー（固定） */}
      <SidebarUserFooter {...footerProps} />
    </>
  )
}

// --- メインコンポーネント ---

/**
 * チャット中心レイアウト。
 * 開始側に折りたたみ可能なサイドバー、反対側に広いコンテンツ領域。
 */
export function AppLayout({
  sidebarOpen,
  onToggleSidebar,
  children,
  courses,
  activeCourseSlug,
  activeLectureSlug,
  recentChats,
  activeChatId,
  instructorQuestions,
  activeChangelog,
  hasUnreadChangelogNotification,
  user,
  theme,
  renderHomeLink,
  onNewChat,
  onChangelogClick,
  onCourseClick,
  onLectureClick,
  onChatClick,
  onRenameChat,
  onInstructorQuestionClick,
  onSettings,
  onToggleTheme,
  onLogout,
}: AppLayoutProps) {
  const sidebarTriggerRef = useRef<HTMLButtonElement>(null)
  const t = useTranslation()
  const navProps = {
    courses,
    activeCourseSlug,
    activeLectureSlug,
    recentChats,
    activeChatId,
    instructorQuestions,
    renderHomeLink,
    onNewChat,
    onCourseClick,
    onLectureClick,
    onChatClick,
    onRenameChat,
    onInstructorQuestionClick,
  }
  const footerProps = {
    user,
    theme,
    activeChangelog,
    hasUnreadChangelogNotification,
    onSettings,
    onToggleTheme,
    onChangelogClick,
    onLogout,
  }

  // <lg ではサイドバーを Radix overlay（モーダル）として描画する。lg+ では下のインライン aside を使う。
  const isDesktop = useIsDesktop()

  return (
    <div className="flex h-dvh">
      {/* デスクトップサイドバー */}
      <aside
        className={cn(
          'hidden flex-col border-e border-border bg-background transition-[width] duration-200 lg:flex',
          sidebarOpen ? 'w-72' : 'w-0 overflow-hidden border-e-0'
        )}
      >
        <SidebarPanel
          onToggleSidebar={onToggleSidebar}
          navProps={navProps}
          footerProps={footerProps}
        />
      </aside>

      {/* メイン領域 */}
      <div className="relative flex flex-1 flex-col overflow-hidden">
        {/* サイドバー開閉ボタン（サイドバー閉じ時: デスクトップ、常時: モバイル） */}
        {/* min-h-14 + pt-safe: ノッチ分を上に確保しつつ、ボタンが切れないよう高さを伸長可にする */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex min-h-14 items-center px-4 pt-safe">
          {!sidebarOpen && (
            <button
              onClick={onToggleSidebar}
              className="pointer-events-auto hidden rounded-md p-1.5 text-muted-foreground transition-colors hover:text-foreground lg:block"
              aria-label={t('nav_sidebar_open')}
            >
              <PanelLeft className="size-4 rtl:-scale-x-100" />
            </button>
          )}
          <button
            onClick={onToggleSidebar}
            ref={sidebarTriggerRef}
            className="pointer-events-auto rounded-md p-1.5 text-muted-foreground transition-colors hover:text-foreground tap-target lg:hidden"
            aria-label={t('nav_menu')}
          >
            <PanelLeft className="size-4 rtl:-scale-x-100" />
          </button>
        </div>

        {/* コンテンツ */}
        {/* tabIndex を外すと、閉じたダイアログがフォーカスの戻り先を失って body へ落ちる */}
        <main tabIndex={-1} className="flex-1 overflow-y-auto outline-none">
          {children}
        </main>
      </div>

      {/* モバイルオーバーレイサイドバー（<lg のみ。Radix で scroll lock / focus trap / aria-modal を満たす） */}
      {!isDesktop && (
        <OverlayPanel
          open={sidebarOpen}
          onOpenChange={(open) => {
            if (!open) onToggleSidebar()
          }}
          side="start"
          ariaLabel={t('nav_menu')}
          restoreFocusRef={sidebarTriggerRef}
        >
          <SidebarPanel
            onToggleSidebar={onToggleSidebar}
            navProps={navProps}
            footerProps={footerProps}
          />
        </OverlayPanel>
      )}
    </div>
  )
}
