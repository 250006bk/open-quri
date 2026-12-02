/** 検査の結果。手元のバックエンドが AI への指摘に直すので、欄の名前を変えない */
export type HtmlCheckReport = {
  /** 捕まえられなかった例外と、扱われなかった Promise の拒否（ボタンを押して起きたものも含む） */
  errors: string[]
  /** CSP で止めた読み込み */
  blocked: string[]
  /** 本文の文字数（ボタンを押す前に測る） */
  textLength: number
  /** 横にはみ出したか（ボタンを押す前に測る） */
  overflowsWidth: boolean
  /** 操作できる要素の数 */
  interactive: number
  /** 約束の形の quri.report が一度でも届いたか（枠の言い分ではなく、受け取った知らせで決める） */
  reported: boolean
}

/** 枠が送る検査の結果。quri.report を呼んだかは、教材のコードが偽れるので枠には言わせない */
type FrameCheckReport = Omit<HtmlCheckReport, 'reported'>

/** 教材が quri.report で知らせる学習者の結果。教材を作る AI との約束の形 */
export type ArtifactResult = {
  completed: boolean
  score?: number
  maxScore?: number
  detail?: string
}

export type FrameMessage =
  | { type: 'report'; result: ArtifactResult }
  | { type: 'check'; report: FrameCheckReport }

// 検査の結果は AI に渡すので、教材のコードが大きなものを送っても膨らませない
const MAX_ITEMS = 10
const MAX_TEXT = 300

type Fields = Record<string, unknown>

function isFields(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function strings(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((item): item is string => typeof item === 'string')
    .slice(0, MAX_ITEMS)
    .map((item) => item.slice(0, MAX_TEXT))
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0
}

function readReport(value: unknown): FrameCheckReport {
  const fields = isFields(value) ? value : {}
  return {
    errors: strings(fields.errors),
    blocked: strings(fields.blocked),
    textLength: count(fields.textLength),
    overflowsWidth: fields.overflowsWidth === true,
    interactive: count(fields.interactive),
  }
}

const optional = (value: unknown, valid: (v: unknown) => boolean) =>
  value === undefined || valid(value)
const isFiniteNumber = (v: unknown) => typeof v === 'number' && Number.isFinite(v)

// 約束の形を守ったかを運用者が見るので、形の違うものは直さずに捨てる
function readResult(value: unknown): ArtifactResult | null {
  if (!isFields(value) || typeof value.completed !== 'boolean') return null
  const { completed, score, maxScore, detail } = value
  if (
    !optional(score, isFiniteNumber) ||
    !optional(maxScore, isFiniteNumber) ||
    !optional(detail, (v) => typeof v === 'string')
  ) {
    return null
  }
  return {
    completed,
    ...(score === undefined ? {} : { score: score as number }),
    ...(maxScore === undefined ? {} : { maxScore: maxScore as number }),
    ...(detail === undefined ? {} : { detail: (detail as string).slice(0, MAX_TEXT) }),
  }
}

/** 教材の枠（frame-document.ts の host script）からの知らせを読む。教材のコードも同じ形を偽って送れるので、ここで形を確かめる */
export function readFrameMessage(data: unknown): FrameMessage | null {
  if (!isFields(data) || data.source !== 'quri-artifact') return null
  if (data.type === 'check') return { type: 'check', report: readReport(data.report) }
  if (data.type !== 'report') return null
  const result = readResult(data.result)
  return result ? { type: 'report', result } : null
}
