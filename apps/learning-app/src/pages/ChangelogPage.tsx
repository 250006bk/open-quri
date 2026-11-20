import { useEffect } from 'react'
import { PlayCircle, Rocket, Sparkles, Wrench } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  changelogEntries,
  toChangelogLocale,
  formatChangelogDate,
  roadmapItems,
  UpdateShowcaseDialog,
  useChangelogSeenStore,
  useChangelogShowcaseReplay,
  type ChangelogEntry,
  type ShowcaseEntry,
} from '@/features/changelog'
import { useTranslation } from '@/i18n/messages'
import { useLocaleStore, useUiLocale } from '@/stores/localeStore'

function getTypeIcon(type: ChangelogEntry['type']) {
  if (type === 'feature') return Rocket
  if (type === 'improvement') return Sparkles
  return Wrench
}

function getTypeIconClassName(type: ChangelogEntry['type']) {
  if (type === 'feature') return 'text-accent'
  if (type === 'improvement') return 'text-accent'
  return 'text-secondary-foreground'
}

const chipClassName = 'border-border bg-card/80 text-foreground backdrop-blur-sm'
const roadmapChipClassName = 'rounded-sm border-border bg-card/80 text-foreground backdrop-blur-sm'
const surfaceClassName = 'border-border bg-card/80 backdrop-blur-sm'

function hasShowcase(entry: ChangelogEntry): entry is ShowcaseEntry {
  return entry.showcase !== undefined
}

export default function ChangelogPage() {
  const t = useTranslation()
  const locale = useLocaleStore((s) => s.locale)
  const uiLocale = toChangelogLocale(useUiLocale())
  const replay = useChangelogShowcaseReplay()
  const markCurrentVersionSeen = useChangelogSeenStore((s) => s.markCurrentVersionSeen)

  useEffect(() => {
    markCurrentVersionSeen()
  }, [markCurrentVersionSeen])

  return (
    <div className="h-full overflow-y-auto px-5 py-16 sm:px-8 lg:px-12">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-10">
        <header className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            {t('changelog_title')}
          </h1>
          <p className="max-w-2xl text-sm leading-6 text-secondary-foreground">
            {t('changelog_description')}
          </p>
        </header>

        <section aria-labelledby="roadmap-heading" className="space-y-4">
          <h2 id="roadmap-heading" className="text-lg font-semibold text-foreground">
            {t('changelog_roadmap_heading')}
          </h2>
          <div className="flex flex-wrap gap-2">
            {roadmapItems.map((item) => (
              <Badge
                key={item.label.en}
                variant="outline"
                className={`h-8 gap-2 px-3 text-sm font-medium ${roadmapChipClassName} ${
                  item.status === 'inProgress' ? 'border-accent/30' : ''
                }`}
              >
                <span>{item.label[uiLocale]}</span>
                {item.status === 'inProgress' && (
                  <span className="text-xs font-normal text-accent">
                    {t('changelog_status_in_progress')}
                  </span>
                )}
              </Badge>
            ))}
          </div>
        </section>

        <section aria-labelledby="updates-heading" className="space-y-5">
          <h2 id="updates-heading" className="text-lg font-semibold text-foreground">
            {t('changelog_updates_heading')}
          </h2>
          <div>
            {changelogEntries.map((entry, index) => {
              const TypeIcon = getTypeIcon(entry.type)

              return (
                <article
                  key={`${entry.date}-${entry.title.en}`}
                  className="relative pb-8 pl-9 last:pb-0 sm:pl-11"
                >
                  {index < changelogEntries.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-3 top-9 border-l border-dashed border-border sm:left-4"
                    />
                  )}
                  <span
                    aria-hidden="true"
                    className={`absolute left-0 top-0 flex size-7 items-center justify-center rounded-full border sm:size-8 ${surfaceClassName}`}
                  >
                    <TypeIcon className={`size-3.5 ${getTypeIconClassName(entry.type)}`} />
                  </span>

                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <time
                      dateTime={entry.date}
                      className="text-sm font-medium text-secondary-foreground sm:text-base"
                    >
                      {formatChangelogDate(entry.date, locale)}
                    </time>
                  </div>

                  <div className={`mt-3 rounded-lg border p-5 ${surfaceClassName}`}>
                    <div className="space-y-2">
                      <h3 className="text-base font-semibold leading-6 text-foreground">
                        {entry.title[uiLocale]}
                      </h3>
                      <p className="text-sm leading-6 text-secondary-foreground">
                        {entry.description[uiLocale]}
                      </p>
                    </div>
                    {hasShowcase(entry) && (
                      <div className="mt-4 border-t border-border pt-4">
                        <Button variant="outline" size="sm" onClick={() => replay.start(entry)}>
                          <PlayCircle className="size-4" />
                          {t('changelog_showcase_replay')}
                        </Button>
                      </div>
                    )}
                    <div className="mt-4 flex flex-wrap gap-2">
                      {entry.categories.map((category) => (
                        <Badge key={category.en} variant="outline" className={chipClassName}>
                          {category[uiLocale]}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      </div>
      {replay.entry && (
        <UpdateShowcaseDialog
          entry={replay.entry}
          open={true}
          onOpenChange={(open) => {
            if (!open) replay.end()
          }}
        />
      )}
    </div>
  )
}
