import type { LocalizedText } from './locale'

export type RoadmapItem = {
  label: LocalizedText
  status?: 'inProgress'
}

export type ShowcaseStep = {
  // object-fit: cover で表示するので、16:10 以外を渡すと端が欠ける
  image: string
  title: LocalizedText
  description: LocalizedText
}

export type ChangelogShowcase = {
  // 過去に使った値を再利用すると、その告知を見た人に新しい告知が出ない
  id: string
  // 0 枚だと開いても何も出ないので、型で 1 枚以上を要求する
  steps: [ShowcaseStep, ...ShowcaseStep[]]
}

export type ChangelogEntry = {
  date: string
  type: 'feature' | 'improvement' | 'fix'
  title: LocalizedText
  description: LocalizedText
  categories: LocalizedText[]
  showcase?: ChangelogShowcase
}
