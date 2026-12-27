import type { components } from '@quri/contracts/types'

type MaterialBase = components['schemas']['MaterialBase']
type FileType = components['schemas']['FileType']

/** 教材の通常閲覧・一覧で実際に選ばれたドキュメントの、画面が使う値。 */
export type SelectedMaterialDocument = {
  /** ドキュメントの ID。旧サーバーの応答では特定できないため null */
  id: string | null
  locale: string | null
  title: string
  revisedAt: string
}

/** `document` を返さない旧サーバーでは、選択されたドキュメントと同値の旧フィールドで描画する。 */
export function selectedMaterialDocument(
  material: Pick<MaterialBase, 'title' | 'revised_at' | 'document'>
): SelectedMaterialDocument {
  const { document } = material
  if (document) {
    return {
      id: document.id,
      locale: document.locale,
      title: document.title,
      revisedAt: document.revised_at,
    }
  }
  return { id: null, locale: null, title: material.title, revisedAt: material.revised_at }
}

/** 受講生の一覧に表示する改訂日時。表示設定がオンで、選ばれた document が返っているときだけ返す（旧サーバーの教材直下の日時は使わない）。 */
export function displayedRevisedAt(
  material: Pick<MaterialBase, 'revision_date_display_enabled' | 'document'>
): string | undefined {
  if (material.revision_date_display_enabled !== true) return undefined
  return material.document?.revised_at
}

function replaceInvalidFileNameCharacters(value: string) {
  return value.replace(/[\\/:*?"<>|]/g, '_')
}

const FILE_EXTENSION: Record<string, string> = {
  pdf: '.pdf',
  ipynb: '.ipynb',
  txt: '.txt',
  xlsx: '.xlsx',
  docx: '.docx',
} satisfies Record<NonNullable<FileType>, string>

/** タイトルが空なら空文字を返し、保存名をブラウザの既定名に任せる。 */
export function materialDownloadFileName(title: string, fileType: string | null): string {
  const base = title.trim()
  if (base === '') return ''
  const safe = replaceInvalidFileNameCharacters(base)
  const extension = fileType ? FILE_EXTENSION[fileType] : undefined
  if (!extension || safe.toLowerCase().endsWith(extension)) return safe
  return `${safe}${extension}`
}

const MAX_ARCHIVE_FILE_NAME_BYTES = 255
const WINDOWS_RESERVED_NAME = /^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]) *(?:\.|$)/i
const fileNameEncoder = new TextEncoder()

function safeFileName(title: string) {
  const trimmedTitle = replaceInvalidFileNameCharacters(title)
    .replace(/[^\x20-\uFFFF]/g, '_')
    .trim()
  let titleEnd = trimmedTitle.length
  while (
    titleEnd > 0 &&
    (trimmedTitle[titleEnd - 1] === '.' || trimmedTitle[titleEnd - 1] === ' ')
  ) {
    titleEnd -= 1
  }
  const normalizedTitle = trimmedTitle.slice(0, titleEnd)
  return WINDOWS_RESERVED_NAME.test(normalizedTitle)
    ? `_${normalizedTitle}`
    : normalizedTitle || 'material'
}

function truncateFileName(value: string, maxBytes: number) {
  let result = ''
  let bytes = 0
  // UTF-16の途中で切ると絵文字が壊れるため、コードポイント単位でUTF-8の長さを測る。
  for (const character of value) {
    bytes += fileNameEncoder.encode(character).byteLength
    if (bytes > maxBytes) break
    result += character
  }
  return result
}

function fitFileName(name: string, suffix: string) {
  const dot = name.lastIndexOf('.')
  let base = dot > 0 ? name.slice(0, dot) : name
  let extension = dot > 0 ? name.slice(dot) : ''
  if (fileNameEncoder.encode(suffix + extension).byteLength >= MAX_ARCHIVE_FILE_NAME_BYTES) {
    // 拡張子だけで上限に達する不明形式は、名前全体を短縮して連番の余地を残す。
    base = name
    extension = ''
  }
  const tail = suffix + extension
  const maxBaseBytes = MAX_ARCHIVE_FILE_NAME_BYTES - fileNameEncoder.encode(tail).byteLength
  let fittedBase = truncateFileName(base, maxBaseBytes)
  if (!tail) fittedBase = fittedBase.replace(/[. ]+$/, '')
  if (!fittedBase) fittedBase = maxBaseBytes >= 8 ? 'material' : '_'
  if (WINDOWS_RESERVED_NAME.test(fittedBase + tail)) {
    fittedBase = '_' + truncateFileName(fittedBase, maxBaseBytes - 1)
  }
  return fittedBase + tail
}

/** ZIPの保存名・内包名を補正し、拡張子・連番を含め255 UTF-8バイト以内にする。 */
export function archiveFileName(fileName: string, usedNames = new Set<string>()) {
  const safeName = safeFileName(fileName)
  const dot = safeName.lastIndexOf('.')
  const name = dot > 0 ? safeFileName(safeName.slice(0, dot)) + safeName.slice(dot) : safeName
  let candidate = fitFileName(name, '')
  let suffix = 2
  while (usedNames.has(candidate.toLowerCase())) {
    candidate = fitFileName(name, ` (${suffix})`)
    suffix += 1
  }
  usedNames.add(candidate.toLowerCase())
  return candidate
}
