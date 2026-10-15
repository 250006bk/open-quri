/**
 * locales.json の型定義。
 * 言語マスタ（Quri 全体で対応する言語の選択肢）。
 */
export interface LocaleMasterEntry {
  /** ISO 639-1 小文字 2 文字の言語コード */
  code: string
  /** 英語名 */
  global_label: string
  /** 現地語名 */
  local_label: string
  /** 受講生の表示言語の選択肢に出すか */
  published: boolean
}

declare const locales: readonly LocaleMasterEntry[]
export default locales
