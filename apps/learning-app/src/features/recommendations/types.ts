/**
 * 推薦の絞り込みスコープ。
 *
 * - 未指定: 所属コース横断の推薦
 * - `courseSlug` のみ: そのコースに絞った推薦
 * - `courseSlug` + `lectureSlug`: その講義に絞った推薦
 *
 * `lectureSlug` のみ（`courseSlug` なし）は無効で、講義スコープにはならない。
 */
export type RecommendationScope = {
  courseSlug?: string
  lectureSlug?: string
}
