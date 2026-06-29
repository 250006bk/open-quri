import { http, HttpResponse, delay, passthrough } from 'msw'

import { resolveLocalized, type Localized } from './users'

// コース・講義タイトルは ja/en を両持ちし、`resolveLocalized` (users.ts) で currentLocale に
// 応じて解決する。実 backend は read 経路で `user_settings.display_locale` を解決し、副言語
// 未登録時は主言語へフォールバックして単一 `title` で返す。MSW でもこの意味論を再現する。
// （レスポンス shape は単一 `title` のまま。教材タイトル `def.title` は対象外。）

// Mock data for openapi-fetch (courses/lectures list endpoints)
// - llm-2026s: ja 主言語・英訳ありコース（lecture-05 のみ英訳なし＝講義単位フォールバック）
// - dl-2026s: ja 主言語・英訳なしコース（en 設定でも ja 値＝コース単位フォールバック）
// - ml-intro: en 主言語・日本語訳なしコース（ja 設定でも en 値＝逆方向フォールバック）
const mockCourseList: Array<{ slug: string; titles: Localized; start_date: string | null }> = [
  {
    slug: 'llm-2026s',
    titles: { ja: 'LLM講座 2026 Spring', en: 'LLM Course 2026 Spring' },
    start_date: '2026-04-01',
  },
  {
    slug: 'dl-2026s',
    titles: { ja: '深層学習 応用講座 2026 Spring' },
    start_date: '2026-04-15',
  },
  {
    slug: 'ml-intro',
    titles: { en: 'Intro to Machine Learning 2026' },
    start_date: null,
  },
]

const mockLectures: Record<
  string,
  Array<{ slug: string; titles: Localized; scheduled_at: string | null }>
> = {
  'llm-2026s': [
    {
      slug: 'lecture-01',
      titles: {
        ja: '第1回 大規模言語モデルの基礎',
        en: 'Lecture 1: Fundamentals of Large Language Models',
      },
      scheduled_at: '2026-04-08T10:00:00+09:00',
    },
    {
      slug: 'lecture-02',
      titles: { ja: '第2回 Transformer アーキテクチャ', en: 'Lecture 2: Transformer Architecture' },
      scheduled_at: '2026-04-15T10:00:00+09:00',
    },
    {
      slug: 'lecture-03',
      titles: { ja: '第3回 ファインチューニングと RLHF', en: 'Lecture 3: Fine-tuning and RLHF' },
      scheduled_at: '2026-04-22T10:00:00+09:00',
    },
    {
      slug: 'lecture-04',
      titles: { ja: '第4回 プロンプトエンジニアリング', en: 'Lecture 4: Prompt Engineering' },
      scheduled_at: '2026-05-06T10:00:00+09:00',
    },
    // 英訳なし講義: en 設定でも ja タイトルのままフォールバック表示される。
    { slug: 'lecture-05', titles: { ja: '第5回 RAG と応用' }, scheduled_at: null },
  ],
  'dl-2026s': [
    {
      slug: 'lecture-01',
      titles: { ja: '第1回 CNN の復習' },
      scheduled_at: '2026-04-15T13:00:00+09:00',
    },
    {
      slug: 'lecture-02',
      titles: { ja: '第2回 GAN と生成モデル' },
      scheduled_at: '2026-04-22T13:00:00+09:00',
    },
  ],
  'ml-intro': [
    {
      slug: 'lecture-01',
      titles: { en: 'Lecture 1: What is Machine Learning?' },
      scheduled_at: null,
    },
  ],
}

// 講義ごとの教材定義（タイトルとメタ情報をリアルに）
const lectureMaterials: Record<
  string,
  Array<{
    suffix: string
    title: string
    document_type: 'file' | 'link'
    file_type?: 'pdf' | 'ipynb' | 'txt' | null
    external_url?: string | null
    google_drive_file_id?: string | null
  }>
> = {
  'lecture-01': [
    { suffix: 'mat-1', title: '講義スライド', document_type: 'file', file_type: 'pdf' },
    {
      suffix: 'mat-2',
      title: 'LLMの歴史 参考記事',
      document_type: 'link',
      external_url: 'https://example.com/llm-history',
    },
    {
      // 非 HTTP(S) URI を持つ LinkDocument。API は external_url: null で返すため
      // learning-app 側でクリック不可カードとして表示される。
      suffix: 'mat-3',
      title: 'Notion メモ（非対応スキーマ）',
      document_type: 'link',
      external_url: null,
    },
    {
      suffix: 'mat-hidden',
      title: '講義書き起こし（RAG用）',
      document_type: 'file',
      file_type: 'txt',
    },
  ],
  'lecture-02': [
    { suffix: 'mat-1', title: '講義スライド', document_type: 'file', file_type: 'pdf' },
    {
      suffix: 'mat-2',
      title: 'Attention Is All You Need',
      document_type: 'link',
      external_url: 'https://arxiv.org/abs/1706.03762',
    },
    {
      suffix: 'mat-3',
      title: '演習ノートブック',
      document_type: 'file',
      file_type: 'ipynb',
      google_drive_file_id: '1ud1Qqea58a_dstGbiPvdOSFh90n2x0IU',
    },
  ],
  'lecture-03': [
    { suffix: 'mat-1', title: '講義スライド', document_type: 'file', file_type: 'pdf' },
    {
      suffix: 'mat-2',
      title: 'RLHF 解説記事',
      document_type: 'link',
      external_url: 'https://example.com/rlhf',
    },
  ],
  'lecture-04': [
    { suffix: 'mat-1', title: '講義スライド', document_type: 'file', file_type: 'pdf' },
  ],
  'lecture-05': [
    { suffix: 'mat-1', title: '講義スライド', document_type: 'file', file_type: 'pdf' },
    {
      suffix: 'mat-2',
      title: 'RAG 実装ガイド',
      document_type: 'link',
      external_url: 'https://example.com/rag-guide',
    },
  ],
}

// デフォルト教材（定義がない講義用）
const defaultMaterials = [
  { suffix: 'mat-1', title: 'スライド', document_type: 'file' as const, file_type: 'pdf' as const },
  {
    suffix: 'mat-2',
    title: '参考資料',
    document_type: 'link' as const,
    external_url: 'https://example.com/ref',
  },
]

// 動作確認用のサンプル教材。権利保護のためリポジトリには同梱しない。
// 手元で教材ビューアを確認する場合は、ルート README「動作確認用のサンプル教材」に従い
// 任意の PDF / ipynb を public/ に同名で配置する（未配置なら 404 になる）。
const SAMPLE_PDF_PORTRAIT = '/sample_portrait.pdf'
const SAMPLE_PDF_LANDSCAPE = '/sample_landscape.pdf'
const SAMPLE_NOTEBOOK = '/sample_notebook.ipynb'

const LANDSCAPE_TITLES = ['講義スライド', '環境構築ガイド', 'スライド']
const NOTEBOOK_TITLES = ['演習ノートブック']

function getSampleFileUrl(title: string): string {
  if (NOTEBOOK_TITLES.some((t) => title.includes(t))) return SAMPLE_NOTEBOOK
  return LANDSCAPE_TITLES.some((t) => title.includes(t))
    ? SAMPLE_PDF_LANDSCAPE
    : SAMPLE_PDF_PORTRAIT
}

function getMaterialsForLecture(courseSlug: string, lectureSlug: string, lectureTitle: string) {
  const course = mockCourseList.find((c) => c.slug === courseSlug)
  const courseTitle = course ? resolveLocalized(course.titles) : null
  const defs = lectureMaterials[lectureSlug] ?? defaultMaterials
  return defs.map((def, index) => ({
    id: `${courseSlug}-${lectureSlug}-${def.suffix}`,
    title: def.title,
    document_type: def.document_type,
    file_type: def.file_type ?? null,
    google_drive_file_id: def.google_drive_file_id ?? null,
    content_url: def.document_type === 'file' ? getSampleFileUrl(def.title) : null,
    external_url: def.document_type === 'link' ? (def.external_url ?? null) : null,
    indexing_status: 'indexed' as const,
    revised_at: '2026-03-01T10:00:00+09:00',
    course_slug: courseSlug,
    course_title: courseTitle,
    lecture_slug: lectureSlug,
    lecture_title: lectureTitle,
    visible: def.suffix !== 'mat-hidden',
    downloadable: def.suffix !== 'mat-hidden',
    display_order: index,
  }))
}

// コース直属の教材（講義に紐づかない、シラバス等）
const courseMaterials: Record<
  string,
  Array<{
    suffix: string
    title: string
    document_type: 'file' | 'link'
    file_type?: 'pdf' | 'ipynb' | 'txt' | null
    external_url?: string | null
    google_drive_file_id?: string | null
    indexing_status?: 'pending' | 'processing' | 'indexed' | 'failed' | 'skipped'
  }>
> = {
  'llm-2026s': [
    { suffix: 'course-mat-1', title: 'コースシラバス', document_type: 'file', file_type: 'pdf' },
    {
      suffix: 'course-mat-2',
      title: '参考文献リスト',
      document_type: 'link',
      external_url: 'https://example.com/references',
      indexing_status: 'skipped',
    },
    {
      suffix: 'course-mat-3',
      title: '環境構築ガイド',
      document_type: 'file',
      file_type: 'pdf',
    },
    {
      suffix: 'course-mat-4',
      title: '共通演習ノートブック',
      document_type: 'file',
      file_type: 'ipynb',
      google_drive_file_id: '1ud1Qqea58a_dstGbiPvdOSFh90n2x0IU',
    },
  ],
  'dl-2026s': [
    { suffix: 'course-mat-1', title: 'コースシラバス', document_type: 'file', file_type: 'pdf' },
  ],
}

function getCourseMaterials(courseSlug: string) {
  const course = mockCourseList.find((c) => c.slug === courseSlug)
  const courseTitle = course ? resolveLocalized(course.titles) : null
  const defs = courseMaterials[courseSlug] ?? []
  return defs.map((def, index) => ({
    id: `${courseSlug}-${def.suffix}`,
    title: def.title,
    document_type: def.document_type,
    file_type: def.file_type ?? null,
    google_drive_file_id: def.google_drive_file_id ?? null,
    content_url: def.document_type === 'file' ? getSampleFileUrl(def.title) : null,
    external_url: def.document_type === 'link' ? (def.external_url ?? null) : null,
    indexing_status: def.indexing_status ?? ('indexed' as const),
    revised_at: '2026-03-01T10:00:00+09:00',
    course_slug: courseSlug,
    course_title: courseTitle,
    lecture_slug: null,
    lecture_title: null,
    visible: true,
    downloadable: true,
    display_order: index,
  }))
}

// 全教材をフラットに生成（material detail 用）
function getAllMaterials() {
  const materials: Array<ReturnType<typeof getMaterialsForLecture>[number]> = []
  for (const [courseSlug, lectures] of Object.entries(mockLectures)) {
    materials.push(...(getCourseMaterials(courseSlug) as unknown as typeof materials))
    for (const lecture of lectures) {
      materials.push(
        ...getMaterialsForLecture(courseSlug, lecture.slug, resolveLocalized(lecture.titles))
      )
    }
  }
  return materials
}

export const materialsHandlers = [
  // 静的ファイル（PDF・ノートブック）はViteにパススルー
  http.get('/*.pdf', () => passthrough()),
  http.get('/*.ipynb', () => passthrough()),

  // 受講中コース一覧（講義付き）
  http.get('/v1/users/me/courses', async () => {
    await delay(200)
    const courses = mockCourseList.map((c) => ({
      slug: c.slug,
      title: resolveLocalized(c.titles),
      start_date: c.start_date,
      lectures: (mockLectures[c.slug] ?? []).map((l) => ({
        slug: l.slug,
        title: resolveLocalized(l.titles),
        scheduled_at: l.scheduled_at,
      })),
    }))
    return HttpResponse.json(courses)
  }),

  // コース直属の教材一覧（講義に紐づかない資料: シラバス等）
  http.get('/v1/courses/:courseSlug/materials', async ({ params, request }) => {
    const { courseSlug } = params as { courseSlug: string }
    await delay(200)
    const url = new URL(request.url)
    const visibleParam = url.searchParams.get('visible')
    let materials = getCourseMaterials(courseSlug)
    if (visibleParam === 'true') {
      materials = materials.filter((m) => m.visible === true)
    } else if (visibleParam === 'false') {
      materials = materials.filter((m) => m.visible === false)
    }
    return HttpResponse.json(materials)
  }),

  // Material detail
  http.get('/v1/materials/:materialId', async ({ params }) => {
    const { materialId } = params as { materialId: string }
    await delay(200)

    const material = getAllMaterials().find((m) => m.id === materialId)
    if (!material) {
      return HttpResponse.json({ detail: 'Material not found' }, { status: 404 })
    }
    return HttpResponse.json(material)
  }),

  // Lecture materials list (must come before lecture detail to avoid :lectureSlug matching "slug/materials")
  http.get(
    '/v1/courses/:courseSlug/lectures/:lectureSlug/materials',
    async ({ params, request }) => {
      const { courseSlug, lectureSlug } = params as { courseSlug: string; lectureSlug: string }
      await delay(200)

      const lectures = mockLectures[courseSlug]
      const lecture = lectures?.find((l) => l.slug === lectureSlug)
      if (!lecture) {
        return HttpResponse.json({ detail: 'Lecture not found' }, { status: 404 })
      }
      const url = new URL(request.url)
      const visibleParam = url.searchParams.get('visible')
      let materials = getMaterialsForLecture(
        courseSlug,
        lectureSlug,
        resolveLocalized(lecture.titles)
      )
      if (visibleParam === 'true') {
        materials = materials.filter((m) => m.visible === true)
      } else if (visibleParam === 'false') {
        materials = materials.filter((m) => m.visible === false)
      }
      return HttpResponse.json(materials)
    }
  ),

  // Lecture detail
  http.get('/v1/courses/:courseSlug/lectures/:lectureSlug', async ({ params }) => {
    const { courseSlug, lectureSlug } = params as { courseSlug: string; lectureSlug: string }
    await delay(200)

    const lectures = mockLectures[courseSlug]
    const lecture = lectures?.find((l) => l.slug === lectureSlug)
    if (!lecture) {
      return HttpResponse.json({ detail: 'Lecture not found' }, { status: 404 })
    }
    return HttpResponse.json({
      slug: lecture.slug,
      title: resolveLocalized(lecture.titles),
      scheduled_at: lecture.scheduled_at,
      topics: [],
      is_quiz_available: lecture.scheduled_at != null,
    })
  }),

  // Lectures list
  http.get('/v1/courses/:courseSlug/lectures', async ({ params }) => {
    const { courseSlug } = params as { courseSlug: string }
    await delay(200)

    const lectures = mockLectures[courseSlug] ?? []
    return HttpResponse.json(
      lectures.map((l) => ({
        slug: l.slug,
        title: resolveLocalized(l.titles),
        scheduled_at: l.scheduled_at,
      }))
    )
  }),

  // Course detail (OpenAPI-compliant CourseDetail)
  http.get('/v1/courses/:courseSlug', async ({ params }) => {
    const { courseSlug } = params as { courseSlug: string }
    await delay(200)

    const course = mockCourseList.find((c) => c.slug === courseSlug)
    if (course) {
      return HttpResponse.json({
        slug: course.slug,
        title: resolveLocalized(course.titles),
        start_date: course.start_date,
      })
    }

    return HttpResponse.json({ detail: 'Course not found' }, { status: 404 })
  }),
]
