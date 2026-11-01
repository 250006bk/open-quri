import { Suspense, useEffect, useRef, useState } from 'react'
import { Loader2, RotateCcw } from 'lucide-react'
import { ErrorBoundary, type FallbackProps } from 'react-error-boundary'
import { QueryErrorResetBoundary, useQueryClient } from '@tanstack/react-query'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Label } from '@/components/ui/label'
import { useApi } from '@/lib/api-context'
import { isApiError } from '@/lib/api'
import { applyLocale, invalidateLocalizedReads, isLocale, type Locale } from '@/lib/i18n'
import { useTranslation } from '@/i18n/messages'
import { buildLocaleOptions } from '../localeOptions'

type ErrorKind = 'unsupported' | 'server' | 'generic'

interface SettingsDialogProps {
  /** モーダルが開いているかどうか。Page 層で state を保持する。 */
  open: boolean
  /** モーダル開閉トグル。AppShell の useState setter を渡す想定。 */
  onOpenChange: (open: boolean) => void
}

/**
 * 設定モーダル。本ストーリーでは言語設定のみ。
 *
 * 即時保存パターン: ラジオ切替で applyLocale を呼んで UI を即時更新し、
 * PATCH /v1/users/me/settings を非同期に発火する。mutation が失敗したら
 * 切替前の locale に戻す (楽観更新 + rollback)。
 *
 * 422 (未対応 locale) はモーダル内 inline error。503 / Network エラーは別の
 * dismissible Dialog で表示する (`frontend/error-handling.md` の「Server error /
 * Network error は Dialog で表示」規約)。Radix Dialog はネスト時の focus trap
 * を扱える。
 *
 * 選択肢は GET /v1/users/me/available-locales と保存済みの言語から組み立てる
 * (`buildLocaleOptions`)。
 *
 * GET /v1/users/me/settings の失敗時は dialog 内の ErrorBoundary で閉じ込める。
 * available-locales の失敗は致命的にせず、選択肢を ja / en と保存済みの言語に縮退させて
 * 通知を出す (ja / en は常に辞書があり切替を退行させないため。通知で「取得失敗」と
 * 「所属コースなしの空」を区別する)。
 *
 * useLocaleBootstrap (useQuery) と同じ query key を共有しており、bootstrap が
 * cache に error を残した状態で dialog を開くと useSuspenseQuery が throw する。
 * 専用 ErrorBoundary を置かないと AppShell.tsx の ErrorBoundary に突き抜けて全
 * UI が ErrorFallback に置き換わり、bootstrap を useQuery 化した設計意図
 * (「一機能の取得失敗で全 UI を倒さない」) と非対称になる。
 *
 * PATCH 飛行中 (mutation.isPending) の dismiss は dialog 側で吸収する。
 * SettingsForm が unmount された後に onError → rollback applyLocale が走ると
 * UI 言語が静かに戻る silent regression が起きるため。進行中フィードバックは
 * SettingsForm の saving indicator + radio disabled で見せる。
 */
export function SettingsDialog({ open, onOpenChange }: SettingsDialogProps) {
  const t = useTranslation()
  const [busy, setBusy] = useState(false)
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && busy) return
        onOpenChange(next)
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('settings_dialog_title')}</DialogTitle>
          <DialogDescription>{t('settings_dialog_description')}</DialogDescription>
        </DialogHeader>
        <QueryErrorResetBoundary>
          {({ reset }) => (
            <ErrorBoundary onReset={reset} FallbackComponent={SettingsLoadErrorFallback}>
              <Suspense fallback={<SettingsLoadingFallback />}>
                <SettingsForm onBusyChange={setBusy} />
              </Suspense>
            </ErrorBoundary>
          )}
        </QueryErrorResetBoundary>
      </DialogContent>
    </Dialog>
  )
}

function SettingsLoadingFallback() {
  return (
    <div className="flex items-center justify-center py-6 text-muted-foreground">
      <Loader2 className="size-5 animate-spin" />
    </div>
  )
}

function SettingsLoadErrorFallback({ resetErrorBoundary }: FallbackProps) {
  const t = useTranslation()
  // QueryErrorResetBoundary と onReset で結線しているため、resetErrorBoundary は
  // ErrorBoundary 自身の reset に加えて useSuspenseQuery の cache error も同時に
  // 捨てる。children 再 mount 時の useSuspenseQuery は新規 fetch を試みる。
  return (
    <div role="alert" className="flex flex-col gap-3 py-4 text-sm">
      <p className="font-medium text-foreground">{t('error_load_title')}</p>
      <p className="text-secondary-foreground">{t('error_load_description')}</p>
      <Button variant="outline" size="sm" className="self-start" onClick={resetErrorBoundary}>
        <RotateCcw className="size-4" />
        {t('error_load_retry')}
      </Button>
    </div>
  )
}

function SettingsForm({ onBusyChange }: { onBusyChange: (busy: boolean) => void }) {
  const t = useTranslation()
  const $api = useApi()
  const queryClient = useQueryClient()
  // waterfall を避けるため、suspense する settings より先に available-locales を呼んで
  // 両リクエストを並列に開始する。available-locales の失敗は非致命 (ja / en と保存済みの
  // 言語に縮退し通知を出す)。settings の query key は useLocaleBootstrap / onSuccess の
  // setQueryData と共有する。
  const { data: available, isError: availableLocalesFailed } = $api.useQuery(
    'get',
    '/v1/users/me/available-locales',
    {},
    { throwOnError: false }
  )
  const { data: settings } = $api.useSuspenseQuery('get', '/v1/users/me/settings')
  const serverLocale: Locale = isLocale(settings.display_locale) ? settings.display_locale : 'ja'
  const localeOptions = buildLocaleOptions(available?.locales ?? [], serverLocale)

  // 楽観更新の現在値 (UI 上の見かけ値)。サーバー応答とは別管理。
  const [selectedLocale, setSelectedLocale] = useState<Locale>(serverLocale)

  // mutation 失敗時に巻き戻す「直前値」。mutation 開始時にスナップショット。
  const previousLocaleRef = useRef<Locale>(serverLocale)

  const [errorKind, setErrorKind] = useState<ErrorKind | null>(null)
  const [savedAt, setSavedAt] = useState<number | null>(null)

  // 成功 banner を 3 秒で消す。timer cleanup を必ず実施。
  useEffect(() => {
    if (savedAt === null) return
    const timer = window.setTimeout(() => setSavedAt(null), 3000)
    return () => window.clearTimeout(timer)
  }, [savedAt])

  // mutation 進行中の dismiss を SettingsDialog 側で抑止するため、isPending を
  // 親へ通知する。useState の setter は identity stable なので副作用の連鎖はない。
  const mutation = $api.useMutation('patch', '/v1/users/me/settings', {
    onSuccess: (_data, variables) => {
      // GET /v1/users/me/settings の cache を即時更新する。useLocaleBootstrap と
      // SettingsForm は同じ query key を共有しており、cache を書き戻さないと:
      //   1. dialog を close → reopen すると useSuspenseQuery は古い cache を返す
      //   2. SettingsForm の useState(serverLocale) が古い値で再初期化される
      //   3. radio の選択状態が Zustand / <html lang> と乖離する
      // PATCH 応答 body を持たない (204) ため、送信した variables.body を真実値として
      // 書き戻す。setQueryData は extra fetch を発生させないので invalidate より軽量。
      queryClient.setQueryData(['get', '/v1/users/me/settings'], {
        display_locale: variables.body.display_locale,
      })
      // PATCH コミット後に初めてサーバーが新 locale を解決するため、このタイミングで
      // 受講生向け read のキャッシュを破棄して再取得させる (楽観タイミングでは旧
      // locale を焼き付けるので不可)。設定 query は上の setQueryData 済みで除外する。
      invalidateLocalizedReads(queryClient)
      setErrorKind(null)
      setSavedAt(Date.now())
    },
    onError: (error: unknown) => {
      const rollbackTarget = previousLocaleRef.current
      applyLocale(rollbackTarget)
      setSelectedLocale(rollbackTarget)
      setSavedAt(null)
      if (!isApiError(error)) {
        setErrorKind('generic')
        return
      }
      if (error.status === 422) {
        setErrorKind('unsupported')
      } else if (error.status >= 500 && error.status < 600) {
        setErrorKind('server')
      } else {
        setErrorKind('generic')
      }
    },
  })

  useEffect(() => {
    onBusyChange(mutation.isPending)
  }, [mutation.isPending, onBusyChange])

  const handleChange = (next: string) => {
    if (!isLocale(next)) return
    if (next === selectedLocale) return
    // 切替前の値をスナップショット。連打しても直前 commit 済み locale のままに保つ。
    previousLocaleRef.current = selectedLocale
    setErrorKind(null)
    setSelectedLocale(next)
    applyLocale(next)
    mutation.mutate({ body: { display_locale: next } })
  }

  return (
    <div className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-3" aria-busy={mutation.isPending}>
        <legend className="text-sm font-medium text-foreground">{t('language_label')}</legend>
        <RadioGroup
          value={selectedLocale}
          onValueChange={handleChange}
          disabled={mutation.isPending}
        >
          {localeOptions.map((option) => (
            <div key={option.code} className="flex items-center gap-2">
              <RadioGroupItem id={`locale-${option.code}`} value={option.code} />
              <Label htmlFor={`locale-${option.code}`}>{option.label}</Label>
            </div>
          ))}
        </RadioGroup>
        {availableLocalesFailed && (
          <p role="status" className="text-sm text-secondary-foreground">
            {t('settings_available_locales_load_failed')}
          </p>
        )}
        {errorKind === 'unsupported' && (
          <p role="alert" className="text-sm text-destructive">
            {t('error_unsupported_locale')}
          </p>
        )}
      </fieldset>
      {mutation.isPending && (
        <p role="status" className="flex items-center gap-2 text-sm text-secondary-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          {t('saving_indicator')}
        </p>
      )}
      {savedAt !== null && errorKind === null && !mutation.isPending && (
        <p role="status" className="text-sm text-secondary-foreground">
          {t('save_success_toast')}
        </p>
      )}
      <SettingsErrorDialog kind={errorKind} onDismiss={() => setErrorKind(null)} />
    </div>
  )
}

function SettingsErrorDialog({
  kind,
  onDismiss,
}: {
  kind: ErrorKind | null
  onDismiss: () => void
}) {
  const t = useTranslation()
  // unsupported は inline error として表示するため Dialog は開かない。
  const open = kind === 'server' || kind === 'generic'
  const title = kind === 'server' ? t('error_server_title') : t('error_generic_title')
  const description =
    kind === 'server' ? t('error_server_description') : t('error_generic_description')
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onDismiss()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" onClick={onDismiss}>
              {t('close_button')}
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
