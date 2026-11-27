import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { userEvent, within } from 'storybook/test'
import type { ShowcaseEntry } from '../constants'
import { UpdateShowcaseDialog } from './UpdateShowcaseDialog'

// public/ の実ファイルを指すと、画像は告知ごとに用意するものなので画像帯が常に空になる
const SCREENSHOT = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 800">
    <rect width="1280" height="800" fill="#ffffff"/>
    <rect width="280" height="800" fill="#fafafa"/>
    <rect x="32" y="40" width="150" height="18" rx="9" fill="#dfe1e4"/>
    <rect x="32" y="104" width="216" height="14" rx="7" fill="#eceef0"/>
    <rect x="32" y="138" width="180" height="14" rx="7" fill="#eceef0"/>
    <rect x="32" y="172" width="200" height="14" rx="7" fill="#eceef0"/>
    <rect x="344" y="72" width="420" height="24" rx="12" fill="#dfe1e4"/>
    <rect x="344" y="140" width="880" height="290" rx="16" fill="#fbfbfc" stroke="#eceef0"/>
    <rect x="384" y="184" width="440" height="18" rx="9" fill="#e4e6e9"/>
    <rect x="384" y="226" width="700" height="14" rx="7" fill="#f0f1f3"/>
    <rect x="384" y="256" width="640" height="14" rx="7" fill="#f0f1f3"/>
    <rect x="384" y="286" width="520" height="14" rx="7" fill="#f0f1f3"/>
    <rect x="344" y="470" width="880" height="230" rx="16" fill="#fbfbfc" stroke="#eceef0"/>
    <rect x="384" y="514" width="360" height="16" rx="8" fill="#e4e6e9"/>
    <rect x="384" y="552" width="700" height="14" rx="7" fill="#f0f1f3"/>
    <rect x="384" y="582" width="560" height="14" rx="7" fill="#f0f1f3"/>
  </svg>`
)}`

const MULTI_STEP_ENTRY: ShowcaseEntry = {
  date: '2026-06-18',
  type: 'feature',
  title: {
    ja: '演習ノートブックをGoogle Colabで開いて実行できるようになりました',
    en: 'You can now open and run exercise notebooks in Google Colab',
  },
  description: { ja: '', en: '' },
  categories: [{ ja: '教材', en: 'Materials' }],
  showcase: {
    id: 'colab-2026-06-18',
    steps: [
      {
        image: SCREENSHOT,
        title: { ja: '教材を開く', en: 'Open the material' },
        description: {
          ja: 'コースの教材一覧から、演習ノートブックの教材を選びます。',
          en: 'Pick a notebook material from the course material list.',
        },
      },
      {
        image: SCREENSHOT,
        title: { ja: 'Colab で開く', en: 'Open in Colab' },
        description: {
          ja: '教材の画面から Colab に移動できます。あなたのアカウントにコピーが作られます。',
          en: 'Move to Colab from the material screen. A copy is created in your own account.',
        },
      },
      {
        image: SCREENSHOT,
        title: { ja: 'コードを実行する', en: 'Run the code' },
        description: {
          ja: 'コピーなので自由に書き換えられます。元の教材は変わりません。',
          en: 'It is your own copy, so you can edit it freely. The original material stays untouched.',
        },
      },
      {
        image: SCREENSHOT,
        title: { ja: 'マイドライブで再開', en: 'Resume from My Drive' },
        description: {
          ja: '次からはマイドライブのリンクから、続きを開けます。',
          en: 'From then on you can reopen it from the link in your Drive.',
        },
      },
    ],
  },
}

const SINGLE_STEP_ENTRY: ShowcaseEntry = {
  date: '2026-06-11',
  type: 'improvement',
  title: {
    ja: 'チャットのプログラムコードが見やすくなり、コピーもしやすくなりました',
    en: 'Code in chat is now easier to read and copy',
  },
  description: { ja: '', en: '' },
  categories: [{ ja: 'チャット', en: 'Chat' }],
  showcase: {
    id: 'code-2026-06-11',
    steps: [
      {
        image: SCREENSHOT,
        title: { ja: '色分けとコピー', en: 'Highlighting and copy' },
        description: {
          ja: '言語名のラベルとコピーボタンが付き、ワンクリックで全体をコピーできます。',
          en: 'A language label and a copy button let you copy the whole block in one click.',
        },
      },
    ],
  },
}

function OpenDialog({ entry }: { entry: ShowcaseEntry }) {
  const [open, setOpen] = useState(true)
  return <UpdateShowcaseDialog entry={entry} open={open} onOpenChange={setOpen} />
}

// ダイアログは portal で描画されるため、操作対象は canvas ではなく document.body から探す
async function clickNext(times: number) {
  const body = within(document.body)
  for (let i = 0; i < times; i++) {
    await userEvent.click(await body.findByRole('button', { name: /次へ|Next/ }))
  }
}

const meta = {
  title: 'Components/changelog/UpdateShowcaseDialog',
  component: UpdateShowcaseDialog,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof UpdateShowcaseDialog>

export default meta
type Story = StoryObj<typeof meta>

/** 開いた直後の 1 枚目。表紙を挟まず、いきなり画面つきで「何がリリースされたか」を伝える */
export const FirstStep: Story = {
  render: () => <OpenDialog entry={MULTI_STEP_ENTRY} />,
}

/** 「次へ」で進んだ 2 枚目。スクリーンショットは見出し・説明と同じ左右の余白で置く */
export const Step: Story = {
  render: () => <OpenDialog entry={MULTI_STEP_ENTRY} />,
  play: async () => {
    await clickNext(1)
  },
}

/** 最後のステップ。ここだけ右のボタンが「完了」になり、押すと閉じる */
export const LastStep: Story = {
  render: () => <OpenDialog entry={MULTI_STEP_ENTRY} />,
  play: async () => {
    await clickNext(3)
  },
}

/** 小さな改善を告知する 1 枚だけのアップデート。ドットが出ず、開いた直後から「完了」になる */
export const SingleStep: Story = {
  render: () => <OpenDialog entry={SINGLE_STEP_ENTRY} />,
}

/** スマートフォン幅。余白とタイトルが一段小さくなり、カードは画面に収まってスクロールは出ない */
export const MobileStep: Story = {
  globals: { viewport: { value: 'iphonePro' } },
  render: () => <OpenDialog entry={MULTI_STEP_ENTRY} />,
  play: async () => {
    await clickNext(1)
  },
}

/** 画面の高さが足りない window。画像だけでなく、文字も余白も含めてカードごと同じ比率で縮める */
export const ShortViewport: Story = {
  globals: { viewport: { value: 'desktopShort' } },
  render: () => <OpenDialog entry={MULTI_STEP_ENTRY} />,
  play: async () => {
    await clickNext(1)
  },
}

/** 説明が 2 行を超え、省略記号で切られる状態 */
export const LongDescription: Story = {
  globals: { viewport: { value: 'iphonePro' } },
  render: () => (
    <OpenDialog
      entry={{
        ...MULTI_STEP_ENTRY,
        showcase: {
          ...MULTI_STEP_ENTRY.showcase,
          steps: [
            {
              ...MULTI_STEP_ENTRY.showcase.steps[0],
              description: {
                ja: 'コースの教材一覧から、演習ノートブックの教材を選びます。ノートブックの教材にはアイコンが付いているので、資料と見分けられます。開くと本文がそのまま読める状態で表示され、右上に Colab で開くためのボタンが出ます。',
                en: 'Pick a notebook material from the course material list. Notebook materials carry their own icon, so you can tell them apart from documents. Opening one shows the contents right away, with a button in the top right for opening it in Colab.',
              },
            },
          ],
        },
      }}
    />
  ),
}

/** 画像が読み込めなかった状態。帯ごと畳まれてカードが縮むが、タイトル・説明・ページ送りは使える */
export const BrokenImage: Story = {
  render: () => (
    <OpenDialog
      entry={{
        ...MULTI_STEP_ENTRY,
        showcase: {
          ...MULTI_STEP_ENTRY.showcase,
          steps: [
            { ...MULTI_STEP_ENTRY.showcase.steps[0], image: '/showcase/does-not-exist.webp' },
          ],
        },
      }}
    />
  ),
}
