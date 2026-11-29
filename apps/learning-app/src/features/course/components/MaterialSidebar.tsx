import { Suspense, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  ChevronRight,
  CircleUser,
  ExternalLink,
  FileText,
  LogOut,
  PanelLeft,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useApi } from '@/lib/api-context'
import { useAuthUser } from '@/lib/auth-context'
import { getContentLocaleAttributes } from '@/lib/content-locale'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n/messages'

interface MaterialSidebarProps {
  courseSlug: string
  activeMaterialId: string
  open?: boolean
  onClose?: () => void
}

/** モバイルオーバーレイ時のみonCloseを呼ぶ */
function useMobileClose(onClose?: () => void) {
  return () => {
    if (onClose && !window.matchMedia('(min-width: 1024px)').matches) {
      onClose()
    }
  }
}

function LectureAccordion({
  courseSlug,
  lecture,
  activeMaterialId,
  defaultExpanded,
  onClose,
}: {
  courseSlug: string
  lecture: { slug: string; title: string; title_locale?: string }
  activeMaterialId: string
  defaultExpanded: boolean
  onClose?: () => void
}) {
  const t = useTranslation()
  const handleMobileClose = useMobileClose(onClose)
  const $api = useApi()
  const { data: materials } = $api.useSuspenseQuery(
    'get',
    '/v1/courses/{course_slug}/lectures/{lecture_slug}/materials',
    {
      params: {
        path: { course_slug: courseSlug, lecture_slug: lecture.slug },
        query: { visible: true },
      },
    }
  )

  const hasActive = materials.some((m) => m.id === activeMaterialId)
  const [expanded, setExpanded] = useState(defaultExpanded || hasActive)

  return (
    <div>
      <div className="group/acc relative flex w-full items-center rounded-lg px-3 py-2">
        {/* アコーディオン開閉: 行全体がクリック領域 */}
        <button
          onClick={() => setExpanded(!expanded)}
          className="absolute inset-0"
          aria-label={expanded ? t('nav_collapse') : t('nav_expand')}
        />
        {/* 講義名リンク: テキスト幅のみ */}
        <Link
          to={`/courses/${courseSlug}/lectures/${lecture.slug}`}
          onClick={handleMobileClose}
          className="relative z-10 text-sm font-medium text-foreground leading-snug line-clamp-2 hover:underline"
          {...getContentLocaleAttributes(lecture.title_locale)}
        >
          {lecture.title}
        </Link>
        {/* Chevron */}
        <span className="ml-auto pl-2 flex-shrink-0 text-secondary-foreground opacity-0 group-hover/acc:opacity-100 transition-opacity">
          {expanded ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
        </span>
      </div>
      {expanded && (
        <div className="space-y-0.5 py-1">
          {materials.map((material) => {
            const isActive = material.id === activeMaterialId
            return (
              <Link
                key={material.id}
                to={`/courses/${courseSlug}/materials/${material.id}`}
                onClick={handleMobileClose}
                className={cn(
                  'flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition-colors ml-3',
                  isActive
                    ? 'bg-background text-foreground font-medium'
                    : 'text-secondary-foreground hover:bg-background hover:text-foreground'
                )}
              >
                {material.document_type === 'link' ? (
                  <ExternalLink className="size-3.5 flex-shrink-0" />
                ) : (
                  <FileText className="size-3.5 flex-shrink-0" />
                )}
                <span className="truncate">{material.title}</span>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default function MaterialSidebar({
  courseSlug,
  activeMaterialId,
  open = false,
  onClose,
}: MaterialSidebarProps) {
  const t = useTranslation()
  const $api = useApi()
  const { userName, onLogout } = useAuthUser()
  const { data: course } = $api.useSuspenseQuery('get', '/v1/courses/{course_slug}', {
    params: { path: { course_slug: courseSlug } },
  })
  const { data: lectures } = $api.useSuspenseQuery('get', '/v1/courses/{course_slug}/lectures', {
    params: { path: { course_slug: courseSlug } },
  })

  const handleMobileClose = useMobileClose(onClose)

  const sidebarContent = (
    <>
      {/* ブランド + 閉じるボタン */}
      <div className="px-4 pt-4 pb-2 flex items-center justify-between">
        <Link
          to="/"
          className="flex items-center gap-1.5 rounded-md transition-colors hover:opacity-70"
          aria-label={t('nav_home_link_aria')}
        >
          <BookOpen className="size-4 text-foreground" />
          <span className="text-sm font-semibold text-foreground">{t('common_brand_name')}</span>
        </Link>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onClose}
          className="hidden lg:inline-flex"
          aria-label={t('nav_sidebar_close')}
        >
          <PanelLeft className="size-4" />
        </Button>
      </div>

      {/* コースに戻る */}
      <Link
        to={`/courses/${courseSlug}`}
        className="group flex items-center gap-1.5 px-4 pb-4 transition-colors"
        onClick={handleMobileClose}
        aria-label={t('nav_back_to_course')}
      >
        <ArrowLeft className="size-3.5 text-secondary-foreground group-hover:text-foreground transition-colors flex-shrink-0" />
        <p
          className="text-xs text-secondary-foreground group-hover:text-foreground transition-colors truncate"
          {...getContentLocaleAttributes(course?.title_locale)}
        >
          {course?.title}
        </p>
      </Link>

      {/* 講義+教材ツリー */}
      <nav className="flex-1 overflow-y-auto px-3 py-1.5 space-y-0.5">
        {lectures.map((lecture, index) => (
          <Suspense
            key={lecture.slug}
            fallback={
              <div className="px-3 py-2">
                <div className="h-4 w-32 animate-pulse rounded bg-background" />
              </div>
            }
          >
            <LectureAccordion
              courseSlug={courseSlug}
              lecture={lecture}
              activeMaterialId={activeMaterialId}
              defaultExpanded={index === 0}
              onClose={onClose}
            />
          </Suspense>
        ))}
      </nav>

      {/* ユーザーメニュー */}
      <div className="px-4 py-3 mt-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex w-full items-center gap-1.5 text-sm text-secondary-foreground hover:text-foreground transition-colors">
              <CircleUser className="size-4" />
              <span className="flex-1 truncate text-left">{userName}</span>
              <ChevronDown className="size-3" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-40">
            <DropdownMenuItem onClick={onLogout}>
              <LogOut className="size-4" />
              {t('common_logout')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </>
  )

  return (
    <>
      {/* lg+: インライン */}
      {open && (
        <aside className="hidden lg:flex flex-col h-screen border-r border-border overflow-hidden">
          {sidebarContent}
        </aside>
      )}

      {/* <lg: オーバーレイ */}
      {open && (
        <>
          <div className="fixed inset-0 z-10 bg-foreground/20 lg:hidden" onClick={onClose} />
          <aside className="fixed left-0 inset-y-0 z-20 w-[280px] flex flex-col glass shadow lg:hidden">
            <div className="flex justify-end px-4 pt-3">
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={onClose}
                aria-label={t('nav_sidebar_close')}
              >
                <X className="size-4" />
              </Button>
            </div>
            {sidebarContent}
          </aside>
        </>
      )}
    </>
  )
}
