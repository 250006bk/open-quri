import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { DesktopSetup } from '../hooks/useDesktopSetup'
import { ErrorMessage } from './ErrorMessage'

interface ApiKeyFormProps {
  apiKey: DesktopSetup['apiKey']
  submitLabel: string
  note: string
}

export function ApiKeyForm({ apiKey, submitLabel, note }: Readonly<ApiKeyFormProps>) {
  return (
    <form
      className="flex w-full flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        void apiKey.connect()
      }}
    >
      <Label htmlFor="api-key">APIキー</Label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id="api-key"
          type="password"
          autoComplete="off"
          spellCheck={false}
          placeholder="sk-…"
          value={apiKey.value}
          onChange={(event) => apiKey.change(event.target.value)}
        />
        <Button id="api-key-connect" type="submit" disabled={apiKey.checking}>
          {apiKey.checking ? '確認しています…' : submitLabel}
        </Button>
      </div>
      <ErrorMessage id="api-key-error" message={apiKey.error} />
      <p className="text-xs leading-relaxed text-secondary-foreground">{note}</p>
    </form>
  )
}
