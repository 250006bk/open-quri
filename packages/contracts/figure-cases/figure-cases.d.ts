/**
 * figure-cases.json の型定義。
 * 描けるかの判定を learning-app と chat-core でそろえるための図の例。
 */
export interface FigureCase {
  /** 例の名前 */
  name: string
  /** 図の形式に合う JSON */
  figure: unknown
}

declare const figureCases: {
  /** どちらも描けると判定する図 */
  drawable: readonly FigureCase[]
  /** どちらも描けないと判定する図 */
  not_drawable: readonly FigureCase[]
  /** 式を読む learning-app だけが描けないと判定する図。chat-core は式を読まないので通す */
  not_drawable_in_learning_app_only: readonly FigureCase[]
}
export default figureCases
