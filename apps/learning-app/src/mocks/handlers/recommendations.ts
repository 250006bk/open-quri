import { http, HttpResponse } from 'msw'

/** 所属コース横断のデフォルト推薦トピック一覧（PageRank ランク順） */
const sampleRecommendedTopics = [
  {
    slug: 'attention-mechanism',
    names: [{ locale: 'ja', name: 'アテンション機構' }],
  },
  {
    slug: 'backpropagation',
    names: [{ locale: 'ja', name: '誤差逆伝播法' }],
  },
  {
    slug: 'transformer-architecture',
    names: [{ locale: 'ja', name: 'Transformer アーキテクチャ' }],
  },
  {
    slug: 'gradient-descent',
    names: [{ locale: 'ja', name: '勾配降下法' }],
  },
]

/** コーススコープ用のサンプル推薦トピック（デモ用に差分を出す） */
const courseRecommendedTopics = [
  {
    slug: 'neural-network-basics',
    names: [{ locale: 'ja', name: 'ニューラルネットワーク基礎' }],
  },
  {
    slug: 'loss-function',
    names: [{ locale: 'ja', name: '損失関数' }],
  },
  {
    slug: 'overfitting',
    names: [{ locale: 'ja', name: '過学習' }],
  },
  {
    slug: 'regularization',
    names: [{ locale: 'ja', name: '正則化' }],
  },
]

/** 講義スコープ用のサンプル推薦トピック（デモ用に差分を出す） */
const lectureRecommendedTopics = [
  {
    slug: 'self-attention',
    names: [{ locale: 'ja', name: '自己注意機構' }],
  },
  {
    slug: 'positional-encoding',
    names: [{ locale: 'ja', name: '位置エンコーディング' }],
  },
  {
    slug: 'multi-head-attention',
    names: [{ locale: 'ja', name: 'マルチヘッドアテンション' }],
  },
]

export const recommendationsHandlers = [
  /** 推薦トピック一覧（course_slug / lecture_slug クエリで絞り込み対応） */
  http.get('/v1/users/me/recommended-topics', ({ request }) => {
    const url = new URL(request.url)
    const lectureSlug = url.searchParams.get('lecture_slug')
    const courseSlug = url.searchParams.get('course_slug')

    // 講義スコープは course_slug + lecture_slug の組み合わせでのみ成立する
    // （フック仕様・本番 API と揃える。lecture_slug 単独では講義スコープにしない）。
    if (courseSlug && lectureSlug) {
      return HttpResponse.json(lectureRecommendedTopics)
    }
    if (courseSlug) {
      return HttpResponse.json(courseRecommendedTopics)
    }
    return HttpResponse.json(sampleRecommendedTopics)
  }),
]
