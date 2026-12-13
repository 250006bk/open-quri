import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect } from 'storybook/test'
import { longMaterialTitles, mockPdfCoverUrl } from '@/stories/fixtures/material-card-story-data'
import { LectureMaterialSection } from './lecture-material-section'
import type { MaterialItem } from './lecture-material-section'

const meta = {
  title: 'Components/screen/lecture/LectureMaterialSection',
  component: LectureMaterialSection,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="mx-auto w-full max-w-2xl p-6">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof LectureMaterialSection>

export default meta
type Story = StoryObj<typeof meta>

const slide: MaterialItem = {
  id: 'mat-1',
  title: '講義スライド',
  documentType: 'file',
  fileType: 'pdf',
  thumbnailUrl: mockPdfCoverUrl,
  description: 'PDF · 42ページ',
  externalUrl: null,
  isIndexingSkipped: false,
  downloadable: true,
}

const notebook: MaterialItem = {
  ...slide,
  id: 'mat-3',
  title: '演習ノートブック',
  fileType: 'ipynb',
  description: 'Jupyter · 12セル',
}

const handout: MaterialItem = {
  ...slide,
  id: 'mat-5',
  title: '事前読解テキスト',
  description: 'PDF · 8ページ',
}

const supplement: MaterialItem = {
  ...slide,
  id: 'mat-6',
  title: '補足資料',
  description: 'PDF · 3ページ',
}

/** 配布を許可していないファイル教材（ダウンロードボタンを出さない） */
const restricted: MaterialItem = {
  ...slide,
  id: 'mat-7',
  title: '配布不可の講義ノート',
  description: 'PDF · 15ページ',
  downloadable: false,
}

const paperLink: MaterialItem = {
  id: 'mat-2',
  title: 'Attention Is All You Need',
  documentType: 'link',
  fileType: null,
  thumbnailUrl: null,
  description: '外部リンク · 論文',
  externalUrl: 'https://arxiv.org/abs/1706.03762',
  isIndexingSkipped: false,
  downloadable: false,
}

/** HTTP(S) でないリンク教材。開けないため補助テキストが「利用できません」になる */
const unopenableLink: MaterialItem = {
  ...paperLink,
  id: 'mat-8',
  title: '学内共有フォルダ',
  description: '外部リンク',
  externalUrl: null,
}

const downloadableSet = [slide, handout, notebook, supplement, restricted, paperLink]

/** ダウンロード導線を持たない講義では、カードを押すと教材閲覧ページへ移動するだけになる */
export const Default: Story = {
  args: {
    materials: [slide, paperLink, unopenableLink],
  },
}

/** ダウンロードできる教材が 2 件以上あると、カード右端の個別ボタンに加えて一括ダウンロードが出る */
export const WithBulkDownload: Story = {
  args: {
    materials: downloadableSet,
    onDownloadMaterials: () => {},
    onDownloadAllMaterials: () => {},
  },
}

/** ダウンロード対象が 1 件なら、一括ボタンは個別ボタンと変わらないので出さない */
export const SingleDownloadable: Story = {
  args: {
    materials: [slide, restricted, paperLink],
    onDownloadMaterials: () => {},
  },
}

/** 順次ダウンロード中は、処理中がスピナー、順番待ちが薄いアイコン、保存を起動できた資料がチェックになる */
export const DownloadInProgress: Story = {
  args: {
    materials: downloadableSet,
    onDownloadMaterials: () => {},
    downloadStates: {
      'mat-1': 'started',
      'mat-5': 'downloading',
      'mat-3': 'queued',
      'mat-6': 'queued',
    },
  },
}

/** 失敗したボタンは警告色になってホバーで理由を出し、押し直しで再試行できる */
export const DownloadFailed: Story = {
  args: {
    materials: downloadableSet,
    onDownloadMaterials: () => {},
    downloadStates: { 'mat-1': 'started', 'mat-3': 'error', 'mat-6': 'error' },
    downloadErrorReasons: { 'mat-3': 'network', 'mat-6': 'unavailable' },
  },
}

/** 設定言語の版が無く英語版が選ばれた教材も 1 件だけ並び、選ばれた版のタイトルを出す */
export const SelectedLanguageVersion: Story = {
  args: {
    materials: [
      {
        ...slide,
        id: 'mat-1',
        documentId: 'doc-en',
        title: 'Lecture slides',
        description: 'PDF',
      },
      { ...paperLink, id: 'mat-2', description: '外部リンク' },
    ],
    materialCardLayout: true,
  },
}

/** 理解度チェックが準備中の講義では、教材と同じグリッドの末尾に案内カードが並ぶ */
export const WithQuizUnavailableCard: Story = {
  args: {
    materials: [slide, paperLink],
    showQuizUnavailableCard: true,
  },
}

const longTitleMaterials: MaterialItem[] = [
  slide,
  { ...slide, fileType: 'ipynb' },
  { ...paperLink, isIndexingSkipped: true },
].map((m, i) => ({ ...m, id: `long-${i}`, title: longMaterialTitles[i] }))

/** 新レイアウトでは日英混在や非常に長い教材名も、カード内で省略されてはみ出さない */
export const MaterialCardLayoutLongTitles: Story = {
  args: {
    materials: longTitleMaterials,
    materialCardLayout: true,
    onDownloadMaterials: () => {},
  },
}

/** 警告はメタ情報行の先頭に置き、右上のダウンロード領域を保つ。 */
export const MaterialCardLayoutWithNotices: Story = {
  args: {
    materials: [
      slide,
      { ...slide, id: 'skipped-pdf', isIndexingSkipped: true },
      { ...paperLink, isIndexingSkipped: true },
    ],
    materialCardLayout: true,
    onDownloadMaterials: () => {},
  },
}

const revisedAtMaterials: MaterialItem[] = [
  { ...slide, displayedRevisedAt: '2026-12-06T14:30:00+09:00' },
  handout,
  { ...notebook, isIndexingSkipped: true, displayedRevisedAt: '2026-11-20T09:05:00+09:00' },
  { ...paperLink, displayedRevisedAt: '2026-10-01T18:00:00+09:00' },
  restricted,
]

/** 旧レイアウトでは、日時を表示する教材だけ説明の下に最終更新の行が増える。日時はブラウザのタイムゾーンで表示される */
export const WithRevisedAt: Story = {
  args: {
    materials: revisedAtMaterials,
    onDownloadMaterials: () => {},
    onDownloadAllMaterials: () => {},
  },
}

/** 新レイアウトでは、日時を表示する教材だけメタ情報行に日時の行が増える。日時が折り返しても、同じ行のカードは表紙の位置が揃う。日時はブラウザのタイムゾーンで表示される */
export const MaterialCardLayoutWithRevisedAt: Story = {
  args: {
    materials: revisedAtMaterials,
    materialCardLayout: true,
    onDownloadMaterials: () => {},
    onDownloadAllMaterials: () => {},
  },
  // 3 列（sm 以上）のまま、日時が折り返すカードが出る幅で描画する。メタ情報行の行数がカードごとに違っても表紙が揃うことを確かめる
  globals: { viewport: { value: 'tablet' } },
  decorators: [
    (Story) => (
      <div className="w-[600px]">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    // 表紙は各カード本体の最後の子要素
    const tops = Array.from(canvasElement.querySelectorAll('[data-card-body] > :last-child')).map(
      (cover) => cover.getBoundingClientRect().top
    )
    const firstRow = tops.slice(0, 3)
    const spread = Math.max(...firstRow) - Math.min(...firstRow)
    // 1 列になると比較が意味を失うため、1 行目の 3 枚が横に並んでいること（日時あり・なし・ありの混在）を前提にする
    await expect(firstRow).toHaveLength(3)
    await expect(Math.abs(tops[3] - tops[0])).toBeGreaterThan(1)
    // 折り返しの行数に左右されないことを確かめるため、日時が 2 行以上に折り返すカードがあることを前提にする
    const dateLineCounts = Array.from(canvasElement.querySelectorAll('time')).map(
      (time) => time.getBoundingClientRect().height / parseFloat(getComputedStyle(time).lineHeight)
    )
    await expect(Math.max(...dateLineCounts)).toBeGreaterThan(1.5)
    // 日時の有無や折り返しの行数にかかわらず、同じ行のカードの表紙の上端が揃う
    await expect(spread).toBeLessThan(1)
    // 日時がカードの外へ横にはみ出さない（overflow-hidden で末尾が切れない）
    for (const time of Array.from(canvasElement.querySelectorAll('time'))) {
      // 日時から、カード本体（data-card-body）までの祖先を順にたどる
      let el = time.parentElement
      while (el) {
        // +1 は小数幅の丸め誤差
        await expect(el.scrollWidth).toBeLessThanOrEqual(el.clientWidth + 1)
        if (el.hasAttribute('data-card-body')) break
        el = el.parentElement
      }
    }
  },
}

/** en の日時（Updated Nov 20, 2026, 9:05 AM）は ja より長い。幅が足りないとき、日付と時刻の間で折り返し、カードの中で末尾が切れない。 */
export const MaterialCardLayoutWithRevisedAtEn: Story = {
  ...MaterialCardLayoutWithRevisedAt,
  globals: { ...MaterialCardLayoutWithRevisedAt.globals, locale: 'en' },
}

/** hi の日時は ja・en と文字幅も書式も違う。折り返してもカードの中で末尾が切れない。 */
export const MaterialCardLayoutWithRevisedAtHi: Story = {
  ...MaterialCardLayoutWithRevisedAt,
  globals: { ...MaterialCardLayoutWithRevisedAt.globals, locale: 'hi' },
}
