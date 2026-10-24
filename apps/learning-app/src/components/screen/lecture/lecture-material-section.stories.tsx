import type { Meta, StoryObj } from '@storybook/react-vite'
import { longMaterialTitles, mockPdfCoverUrl } from '../_shared/material-card-story-data'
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

/**
 * ファイル教材と外部リンク教材が並ぶ基本の状態。
 * ダウンロード導線を持たない講義では、カードを押すと教材閲覧ページへ移動するだけになる。
 *
 * @summary 教材カードの基本形（リンク混在）
 */
export const Default: Story = {
  args: {
    materials: [slide, paperLink, unopenableLink],
  },
}

/**
 * ダウンロードできるファイル教材が 2 件以上ある講義。
 * カード右端の個別ボタンに加えて、右上に一括ダウンロードが出る。
 *
 * @summary ダウンロード導線（個別 + 一括）
 */
export const WithBulkDownload: Story = {
  args: {
    materials: downloadableSet,
    onDownloadMaterials: () => {},
  },
}

/**
 * ダウンロードできるファイルが 1 件しかない講義。
 * 一括ボタンは個別ボタンと変わらないため出さない。
 *
 * @summary ダウンロード対象が 1 件
 */
export const SingleDownloadable: Story = {
  args: {
    materials: [slide, restricted, paperLink],
    onDownloadMaterials: () => {},
  },
}

/**
 * タッチ主体の端末（iPhone / iPad / Android）で開いたときの見え方。
 * 一括ボタンだけを出さず、カードごとのダウンロードはそのまま残す。
 *
 * @summary タッチ端末では一括ボタンを出さない
 */
export const BulkDownloadUnavailable: Story = {
  args: {
    materials: downloadableSet,
    onDownloadMaterials: () => {},
    supportsBulkDownload: false,
  },
}

/**
 * 順次ダウンロードが進行中の瞬間。
 * 処理中はスピナー、順番待ちは薄いアイコン、保存を起動できた資料はチェックになる。
 *
 * @summary ダウンロードの進行中表示
 */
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

/**
 * ダウンロードに失敗した資料が混ざった状態。
 * 失敗したボタンは警告色になり、押し直しで再試行できる。
 * ホバーすると理由（通信失敗 / 配布停止・削除）が出る。
 *
 * @summary ダウンロード失敗と再試行
 */
export const DownloadFailed: Story = {
  args: {
    materials: downloadableSet,
    onDownloadMaterials: () => {},
    downloadStates: { 'mat-1': 'started', 'mat-3': 'error', 'mat-6': 'error' },
    downloadErrorReasons: { 'mat-3': 'network', 'mat-6': 'unavailable' },
  },
}

/**
 * 設定言語の版がなく、英語版が選ばれた教材。
 * 一覧は 1 教材につき 1 件で、選ばれた版のタイトルを表示する（言語別に重複しない）。
 *
 * @summary 選ばれたドキュメントのタイトル
 */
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

/**
 * 理解度チェックが準備中の講義。教材と同じグリッドの末尾に案内カードが並ぶ。
 *
 * @summary 理解度チェック準備中のカードを含む
 */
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

/**
 * 新レイアウト（MaterialCard + 3 列）での長い教材名の確認用。
 * 日本語・英語混在や非常に長い題名でも、カード内で省略されてはみ出さないことを見る。
 *
 * @summary 新レイアウトで長い教材名を表示
 */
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
