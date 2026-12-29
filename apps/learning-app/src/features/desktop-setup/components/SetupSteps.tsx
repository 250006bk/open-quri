import { useState } from 'react'
import { Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { cn } from '@/lib/utils'
import { aiNotice } from '../aiNotice'
import type { AiConnectionKind, SetupStatus } from '../bridge'
import { isReady, type DesktopSetup } from '../hooks/useDesktopSetup'
import { ActionButton } from './ActionButton'
import { AiDataNote } from './AiDataNote'
import { AiMethods } from './AiMethods'
import { AiNotice } from './AiNotice'
import { ErrorMessage } from './ErrorMessage'
import { QuriLoginSection } from './QuriLoginSection'

interface SetupStepsProps {
  setup: DesktopSetup
}

/** 準備画面。Quri へのログインと AI への接続を 1 つずつ見せる */
export function SetupSteps({ setup }: Readonly<SetupStepsProps>) {
  const { status } = setup
  // 準備が済んでいれば、すぐに学習の画面へ進む。準備の手順が一瞬だけ見えないようにする
  const shown = status && !isReady(status) ? status : null
  if (!shown && !setup.error) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <p id="loading" className="text-sm text-secondary-foreground">
          Quriを開いています…
        </p>
      </main>
    )
  }
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background px-5 py-14">
      {shown && (
        <ol id="steps" className="flex gap-6 text-sm">
          <Step number={1} name="Quriにログイン" state={shown.quriSignedIn ? 'done' : 'current'} />
          <Step number={2} name="AIに接続" state={shown.quriSignedIn ? 'current' : 'next'} />
        </ol>
      )}
      <Card className="w-full max-w-lg">
        <CardContent className="flex flex-col gap-4">
          {shown && !shown.quriSignedIn && (
            <QuriLoginSection quri={setup.quri} loginUnreadable={shown.quriLoginUnreadable} />
          )}
          {shown?.quriSignedIn && <AiStep setup={setup} status={shown} />}
          <ErrorMessage id="error" message={setup.error} />
          {setup.failed && (
            <Button id="retry" type="button" variant="outline" onClick={() => void setup.retry()}>
              もう一度試す
            </Button>
          )}
        </CardContent>
      </Card>
    </main>
  )
}

interface StepProps {
  number: number
  name: string
  state: 'done' | 'current' | 'next'
}

function Step({ number, name, state }: Readonly<StepProps>) {
  return (
    <li
      aria-current={state === 'current' ? 'step' : undefined}
      className={cn(
        'flex items-center gap-2',
        state === 'current' && 'font-medium',
        state === 'next' && 'text-secondary-foreground'
      )}
    >
      <span
        className={cn(
          'flex size-6 items-center justify-center rounded-full border text-xs',
          state !== 'next' && 'border-transparent bg-primary text-primary-foreground'
        )}
      >
        {state === 'done' ? <Check className="size-3.5" aria-label="済み" /> : number}
      </span>
      {name}
    </li>
  )
}

function AiStep({ setup, status }: Readonly<SetupStepsProps & { status: SetupStatus }>) {
  const [selected, setSelected] = useState<AiConnectionKind>('chatgpt')
  const { ai } = status
  return (
    <section id="ai" aria-labelledby="ai-heading" className="flex flex-col gap-4">
      <h1 id="ai-heading" className="text-xl font-semibold">
        AIの使い方を選ぶ
      </h1>
      <p className="text-sm leading-relaxed text-secondary-foreground">
        質問への回答や教材づくりに使います。あとから設定で変えられます。
      </p>
      <AiNotice setup={setup} ai={ai} text={aiNotice(ai)} />
      <RadioGroup
        aria-labelledby="ai-heading"
        className="grid-cols-1 gap-3"
        value={selected}
        onValueChange={(value) => setSelected(value === 'api_key' ? 'api_key' : 'chatgpt')}
      >
        <AiMethods
          setup={setup}
          ai={ai}
          selected={selected}
          renderTitle={(kind, name) => (
            <>
              <RadioGroupItem id={`select-${kind}`} value={kind} />
              <Label htmlFor={`select-${kind}`}>{name}</Label>
            </>
          )}
        />
      </RadioGroup>
      {/* 送る前に読めるよう、接続する前は開いておく */}
      <AiDataNote defaultOpen />
      {ai.connection && (
        <ActionButton id="open-app" className="w-full" onAction={setup.openApp}>
          Quriを開く
        </ActionButton>
      )}
    </section>
  )
}
