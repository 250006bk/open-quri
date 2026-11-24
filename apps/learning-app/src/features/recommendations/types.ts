/** 未指定は所属コース横断。`lectureSlug` は `courseSlug` と組で渡したときだけ講義に絞る */
export type RecommendationScope = {
  courseSlug?: string
  lectureSlug?: string
}
