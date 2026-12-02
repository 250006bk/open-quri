type Checkpoint = Readonly<{ checkpoint: number; created_at: string }>
type LabelOptions = Readonly<{ locale: string; now?: Date; timeZone?: string }>

const TIME = { hour: '2-digit', minute: '2-digit' } as const

function day(date: Date, options: LabelOptions): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: options.timeZone }).format(date)
}

function format(date: Date, options: LabelOptions, withSeconds: boolean): string {
  const today = day(date, options) === day(options.now ?? new Date(), options)
  return new Intl.DateTimeFormat(options.locale, {
    ...TIME,
    ...(withSeconds ? { second: '2-digit' } : {}),
    ...(today ? {} : { month: 'numeric', day: 'numeric' }),
    timeZone: options.timeZone,
  }).format(date)
}

/** チェックポイントを編集日時で示す。今日は時刻だけ、前の日は日付と時刻。同じ分が並ぶものだけ秒まで示す */
export function checkpointLabels(
  checkpoints: readonly Checkpoint[],
  options: LabelOptions
): Map<number, string> {
  const minutes = checkpoints.map((c) => format(new Date(c.created_at), options, false))
  return new Map(
    checkpoints.map((c, i) => {
      const repeated = minutes.filter((m) => m === minutes[i]).length > 1
      return [c.checkpoint, repeated ? format(new Date(c.created_at), options, true) : minutes[i]]
    })
  )
}
