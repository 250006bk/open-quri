import { useEffect, useRef, useState } from 'react'
import { CircleUser, Folder, Sparkles, Sun, X, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { aiNotice } from '../aiNotice'
import type { DesktopBridge, SetupStatus } from '../bridge'
import type { DesktopSetup } from '../hooks/useDesktopSetup'
import { ActionButton } from './ActionButton'
import { AiDataNote } from './AiDataNote'
import { AiMethods } from './AiMethods'
import { AiNotice } from './AiNotice'
import { DisplaySection } from './DisplaySection'
import { ErrorMessage } from './ErrorMessage'
import { FoldersSection } from './FoldersSection'

type Section = 'ai' | 'folders' | 'display' | 'account'

const SECTIONS: { id: Section; name: string; icon: LucideIcon }[] = [
  { id: 'ai', name: 'AIへの接続', icon: Sparkles },
  { id: 'folders', name: '手元のフォルダ', icon: Folder },
  { id: 'display', name: '表示', icon: Sun },
  { id: 'account', name: 'アカウント', icon: CircleUser },
]

interface SettingsPanelProps {
  bridge: DesktopBridge
  setup: DesktopSetup
}

/** 設定画面。学習の画面に重ねたページ全体が 1 つのダイアログで、閉じるとメインプロセスがページごと隠す */
export function SettingsPanel({ bridge, setup }: Readonly<SettingsPanelProps>) {
  const [section, setSection] = useState<Section>('ai')
  const panel = useRef<HTMLDivElement>(null)
  const { status, refresh } = setup

  const latestRefresh = useRef(refresh)
  useEffect(() => {
    latestRefresh.current = refresh
  })
  useEffect(() => {
    bridge.onSettingsOpened(() => {
      setSection('ai')
      panel.current?.focus()
      void latestRefresh.current()
    })
  }, [bridge])

  const close = () => {
    setup.clearError()
    setup.apiKey.clear()
    void bridge.closeSettings()
  }
  const { name } = SECTIONS.find(({ id }) => id === section) ?? SECTIONS[0]

  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent
        ref={panel}
        showCloseButton={false}
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          panel.current?.focus()
        }}
        className="flex h-[min(37.5rem,calc(100vh-6rem))] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl sm:flex-row"
      >
        <div className="flex shrink-0 flex-col gap-4 border-b border-border px-2 pt-6 pb-2 sm:w-48 sm:border-e sm:border-b-0 sm:pb-6">
          <DialogTitle className="px-3">設定</DialogTitle>
          <nav aria-label="設定の種類" className="flex flex-wrap gap-0.5 sm:flex-col">
            {SECTIONS.map(({ id, name, icon: Icon }) => (
              <Button
                key={id}
                type="button"
                variant={id === section ? 'secondary' : 'ghost'}
                aria-current={id === section ? 'page' : undefined}
                className="justify-start"
                onClick={() => {
                  setup.clearError()
                  setSection(id)
                }}
              >
                <Icon />
                {name}
              </Button>
            ))}
          </nav>
        </div>
        <DialogClose asChild>
          <Button
            id="close-settings"
            variant="ghost"
            size="icon-sm"
            aria-label="設定を閉じる"
            className="absolute end-3 top-3"
          >
            <X />
          </Button>
        </DialogClose>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-6">
          {status ? (
            <section id={section} aria-labelledby="section-heading" className="flex flex-col gap-4">
              <h2 id="section-heading" className="text-lg leading-none font-semibold">
                {name}
              </h2>
              {section === 'ai' && <AiSection setup={setup} status={status} />}
              {section === 'folders' && <FoldersSection setup={setup} folders={status.folders} />}
              {section === 'display' && <DisplaySection bridge={bridge} setup={setup} />}
              {section === 'account' && <AccountSection setup={setup} />}
            </section>
          ) : (
            !setup.error && (
              <p id="loading" className="text-sm text-secondary-foreground">
                Quriを開いています…
              </p>
            )
          )}
          <ErrorMessage id="error" message={setup.error} />
          {setup.failed && (
            <Button
              id="retry"
              type="button"
              variant="outline"
              className="self-start"
              onClick={() => void setup.retry()}
            >
              もう一度試す
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function AiSection({
  setup,
  status: { ai },
}: Readonly<{ setup: DesktopSetup; status: SetupStatus }>) {
  const notice =
    aiNotice(ai) ||
    (ai.connection
      ? ''
      : 'AIに接続していません。質問に答えるには、どちらかの方法で接続してください。')
  return (
    <>
      <AiNotice setup={setup} ai={ai} text={notice} />
      <AiMethods setup={setup} ai={ai} renderTitle={(_kind, name) => name} />
      <AiDataNote defaultOpen={false} />
    </>
  )
}

function AccountSection({ setup }: Readonly<{ setup: DesktopSetup }>) {
  return (
    <>
      <p className="text-sm leading-relaxed text-secondary-foreground">
        Quriにログイン済みです。講座と教材を読み込むために使います。
      </p>
      <ActionButton
        id="quri-logout"
        variant="outline"
        className="self-start"
        onAction={setup.quri.logout}
      >
        ログアウト
      </ActionButton>
      <p className="text-xs leading-relaxed text-secondary-foreground">
        ログアウトしても、会話、プロジェクト、作った教材、AIへの接続はこのパソコンに残ります。
      </p>
    </>
  )
}
