import type { QuriFigureSteps } from '@quri/contracts/figure'
import { useTranslation } from '@/i18n/messages'
import { cn } from '@/lib/utils'

/** 番号はアプリが振るので、モデルが名前の頭に書いた番号は外す。「0.5 を掛ける」の小数は残す。 */
const stripNumber = (label: string) => label.replace(/^\s*\d+[.．、)](?!\d)\s*/, '')

/** 手順。番号付きのリストで描き、くり返す範囲には説明を添える。 */
export function FigureSteps({ figure }: Readonly<{ figure: QuriFigureSteps }>) {
  const t = useTranslation()
  const { repeat } = figure
  const inRepeat = (index: number) => !!repeat && index >= repeat.from && index <= repeat.to
  return (
    <ol className="m-0 list-none p-0">
      {figure.items.map((item, index) => (
        <li
          key={`${index}-${item.label}`}
          className="relative pb-3 pl-9 text-[13px] leading-normal last:pb-0"
        >
          <span
            aria-hidden
            className="absolute top-0 left-0 grid size-6 place-items-center rounded-full bg-accent/12 text-xs font-bold text-accent"
          >
            {index + 1}
          </span>
          {index < figure.items.length - 1 && (
            <span
              aria-hidden
              className="absolute top-[27px] bottom-0.5 left-[11.5px] w-px bg-border"
            />
          )}
          <div data-step-title className={cn('font-semibold', inRepeat(index) && 'text-accent')}>
            {stripNumber(item.label)}
          </div>
          {item.detail && <div className="text-xs text-muted-foreground">{item.detail}</div>}
          {repeat && index === repeat.to && (
            <div className="mt-1 flex gap-1 text-xs font-semibold text-accent">
              <span aria-hidden>↻</span>
              <span>
                {repeat.label ??
                  t('chat_figure_repeat', { from: repeat.from + 1, to: repeat.to + 1 })}
              </span>
            </div>
          )}
        </li>
      ))}
    </ol>
  )
}
