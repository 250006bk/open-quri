import type { components } from '@quri/contracts/types'
import { t } from '@/i18n/messages'
import { fileTypeLabel } from '@/lib/file-type-label'
import { formatDate, type Locale } from '@/lib/i18n'

type MaterialBase = components['schemas']['MaterialBase']

/** 教材の通常閲覧・一覧で実際に選ばれたドキュメントの、画面が使う値。 */
export type SelectedMaterialDocument = {
  /** ドキュメントの ID。旧サーバーの応答では特定できないため null */
  id: string | null
  locale: string | null
  title: string
  revisedAt: string
}

/**
 * 教材（一覧・詳細）から、選択されたドキュメントの値を取り出す。
 *
 * 旧フィールド（title / revised_at）も選択されたドキュメントと同値なので、`document` を
 * 返さない旧サーバーでは旧フィールドで描画を続ける。
 */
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

const FILE_EXTENSION: Record<string, string> = { pdf: '.pdf', ipynb: '.ipynb', txt: '.txt' }

/**
 * ダウンロードの保存名（タイトル由来）。表示中のドキュメントのタイトルから作る。
 * ファイル名に使えない文字は `_` に置き換え、タイトルが空なら空文字（ブラウザの既定名）を返す。
 */
export function materialDownloadFileName(title: string, fileType: string | null): string {
  const base = title.trim()
  if (base === '') return ''
  const safe = base.replace(/[\\/:*?"<>|]/g, '_')
  const extension = fileType ? FILE_EXTENSION[fileType] : undefined
  if (!extension || safe.toLowerCase().endsWith(extension)) return safe
  return `${safe}${extension}`
}

/** 教材カードの補助テキスト。種別ラベルと、選択されたドキュメントの改訂日を並べる。 */
export function materialListDescription(
  material: { documentType: string; fileType: string | null; revisedAt: string },
  locale: Locale
): string | undefined {
  const revised = formatDate(material.revisedAt, locale, 'short')
  const parts = [
    fileTypeLabel(material.documentType, material.fileType),
    revised ? t('material_revised_at', { date: revised }) : undefined,
  ]
  return parts.filter(Boolean).join(' · ') || undefined
}
