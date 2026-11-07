import { t, type MessageKey } from '@/i18n/messages'

const FILE_TYPE_KEYS: Record<string, MessageKey> = {
  pdf: 'material_filetype_pdf',
  ipynb: 'material_filetype_notebook',
  txt: 'material_filetype_text',
}

/**
 * document_type と file_type から表示用ラベルを返す
 */
export function fileTypeLabel(
  documentType: string,
  fileType: string | null | undefined,
  translate: (key: MessageKey) => string = t
): string | undefined {
  if (documentType === 'link') return translate('material_filetype_external_link')
  if (fileType != null) {
    const key = FILE_TYPE_KEYS[fileType]
    return key ? translate(key) : undefined
  }
  return undefined
}
