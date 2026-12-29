import { useRef, type ReactNode } from 'react'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import type { DesktopBridge, DisplayChange } from '../bridge'
import type { DesktopSetup } from '../hooks/useDesktopSetup'
import { useDisplaySettings } from '../hooks/useDisplaySettings'

interface DisplaySectionProps {
  bridge: DesktopBridge
  setup: DesktopSetup
}

const THEMES = [
  { value: 'light', label: 'ライト' },
  { value: 'dark', label: 'ダーク' },
]

export function DisplaySection({ bridge, setup }: Readonly<DisplaySectionProps>) {
  const { settings, saving, change } = useDisplaySettings(bridge, setup)
  if (!settings) return null
  return (
    <>
      <Choices
        name="locale"
        legend="言語"
        options={settings.locales.map(({ code, label }) => ({ value: code, label }))}
        value={settings.locale}
        disabled={saving}
        onChange={(locale) => change({ kind: 'locale', locale })}
      >
        <p className="text-xs leading-relaxed text-secondary-foreground">
          学習の画面の言語が変わります。この設定画面は日本語だけです。
        </p>
      </Choices>
      <Choices
        name="theme"
        legend="外観"
        options={THEMES}
        value={settings.theme}
        disabled={saving}
        onChange={(theme) => change({ kind: 'theme', theme } as DisplayChange)}
      />
    </>
  )
}

interface ChoicesProps {
  name: string
  legend: string
  options: { value: string; label: string }[]
  value: string
  disabled: boolean
  onChange: (value: string) => Promise<void>
  children?: ReactNode
}

function Choices({
  name,
  legend,
  options,
  value,
  disabled,
  onChange,
  children,
}: Readonly<ChoicesProps>) {
  const ref = useRef<HTMLDivElement>(null)
  // 変えている間は無効にするのでフォーカスが外れる。続けて矢印キーで選べるように戻す
  const handleChange = async (next: string) => {
    await onChange(next)
    // 外れたフォーカスは、body か、囲んでいるダイアログに移る。人がほかへ移したときは奪わない
    if (document.activeElement?.contains(ref.current)) {
      ref.current?.querySelector<HTMLElement>('[data-state="checked"]')?.focus()
    }
  }
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-3 text-sm font-medium">{legend}</legend>
      <RadioGroup
        ref={ref}
        id={name}
        value={value}
        disabled={disabled}
        onValueChange={(next) => void handleChange(next)}
      >
        {options.map((option) => (
          <div key={option.value} className="flex items-center gap-2">
            <RadioGroupItem id={`${name}-${option.value}`} value={option.value} />
            <Label htmlFor={`${name}-${option.value}`}>{option.label}</Label>
          </div>
        ))}
      </RadioGroup>
      {children}
    </fieldset>
  )
}
