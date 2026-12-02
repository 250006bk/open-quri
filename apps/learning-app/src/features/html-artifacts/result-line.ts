import type { ArtifactResult } from './frame-message'

type ResultLabel = 'html_artifacts_result_completed' | 'html_artifacts_result_incomplete'

function scoreText({ score, maxScore }: ArtifactResult): string | null {
  if (score === undefined) return null
  return maxScore === undefined ? String(score) : `${score} / ${maxScore}`
}

/** 教材が知らせた最後の結果を、欄に出す 1 行にする */
export function resultLine(result: ArtifactResult, t: (key: ResultLabel) => string): string {
  return [
    t(result.completed ? 'html_artifacts_result_completed' : 'html_artifacts_result_incomplete'),
    scoreText(result),
    // 欄は 1 行で、同じ文を title の吹き出しにも出すので、教材のコードが detail に入れた改行は空白にし、空白だけなら区切りごと出さない
    result.detail?.replace(/[\r\n\u2028\u2029]+/g, ' ').trim(),
  ]
    .filter(Boolean)
    .join(' · ')
}
