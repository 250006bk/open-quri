/** 付箋の本文の上限（公開契約 `NoteBody` の maxLength と同じ） */
export const NOTE_BODY_MAX_CHARS = 10000

/** 契約に合わせてコードポイント単位で数える（`String.length` はサロゲートペアを 2 と数える） */
export function countNoteBodyChars(body: string): number {
  return [...body].length
}

/** 空白（半角・全角スペース・改行）だけの本文。JS の \s は全角スペースも含む */
export function isNoteBodyBlank(body: string): boolean {
  return !/\S/.test(body)
}
