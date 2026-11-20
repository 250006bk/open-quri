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

export function SettingsDialog({ open, onOpenChange }: SettingsDialogProps) {
  const t = useTranslation()
  const [busy, setBusy] = useState(false)
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // 保存中に閉じると、unmount 後の rollback で UI 言語が黙って戻る
        if (!next && busy) return
        onOpenChange(next)
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('settings_dialog_title')}</DialogTitle>
          <DialogDescription>{t('settings_dialog_description')}</DialogDescription>
        </DialogHeader>
        {/* bootstrap と共有する query の error で AppShell の ErrorBoundary まで全 UI を倒さない */}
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
  // onReset で QueryErrorResetBoundary と結線しているので、useSuspenseQuery の cache error も捨てて取り直す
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
  // waterfall を避けるため suspense する settings より先に呼ぶ。失敗しても辞書のある ja / en で切り替えられる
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

  const mutation = $api.useMutation('patch', '/v1/users/me/settings', {
    onSuccess: (_data, variables) => {
      // 204 で body が無いので送った値を書き戻す。書き戻さないと開き直したとき radio が古い値に戻る
      queryClient.setQueryData(['get', '/v1/users/me/settings'], {
        display_locale: variables.body.display_locale,
      })
      // サーバーが新 locale で解決するのはコミット後なので、楽観タイミングではなくここで破棄する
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

  // 保存中の dismiss を SettingsDialog 側で止めるため、isPending を親へ伝える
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
