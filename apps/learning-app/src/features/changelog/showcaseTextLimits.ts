import type { ShowcaseEntry } from './constants'
import type { ChangelogLocale } from './content'

const STEP_TITLE_MAX: Record<ChangelogLocale, number> = { ja: 22, en: 38 }
const STEP_DESCRIPTION_MAX: Record<ChangelogLocale, number> = { ja: 40, en: 80 }

const LOCALES: readonly ChangelogLocale[] = ['ja', 'en']

/** 本番では長さ超過を検知できないので、開発時だけ警告する */
export function warnIfTextTooLong(entry: ShowcaseEntry | null): void {
  if (import.meta.env.PROD || entry === null) return

  const { id, steps } = entry.showcase
  const warn = (message: string) => console.warn(`[update-showcase] 告知 "${id}" の${message}`)

  for (const locale of LOCALES) {
    steps.forEach((step, index) => {
      const stepNumber = String(index + 1).padStart(2, '0')
      if (step.title[locale].length > STEP_TITLE_MAX[locale]) {
        warn(
          `ステップ ${stepNumber} の見出し（${locale}）が ${STEP_TITLE_MAX[locale]} 文字を超えています。広い画面で 2 行目、狭い画面で 3 行目が切れます。`
        )
      }
      if (step.description[locale].length > STEP_DESCRIPTION_MAX[locale]) {
        warn(
          `ステップ ${stepNumber} の説明（${locale}）が ${STEP_DESCRIPTION_MAX[locale]} 文字を超えています。小さい画面で 3 行目以降が切れます。`
        )
      }
    })
  }
}
