/** locales.json の言語マスタ（Quri 全体で対応する言語の選択肢）の 1 件 */
export interface LocaleMasterEntry {
  /** ISO 639-1 小文字 2 文字の言語コード */
  code: string
  /** 英語名 */
  global_label: string
  /** 現地語名 */
  local_label: string
  /** UI の文字方向 */
  direction: 'ltr' | 'rtl'
  /** `apps/learning-app/src/i18n/locales/<code>.json` があるか。API は新規ユーザーの初期表示言語の候補にこれを使う */
  has_ui_dictionary: boolean
}

declare const locales: readonly LocaleMasterEntry[]
export default locales
