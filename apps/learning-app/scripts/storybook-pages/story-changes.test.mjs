// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { findStoryChanges } from './story-changes.mjs'

const APP = 'apps/learning-app'
const BUTTON = `${APP}/src/components/button.tsx`
const BUTTON_STORIES = `${APP}/src/stories/Button.stories.tsx`
const CARD_STORIES = `${APP}/src/stories/Card.stories.tsx`

const story = (importPath, title, exportName) => ({
  type: 'story',
  id: `${title}--${exportName}`.toLowerCase(),
  title,
  name: exportName,
  exportName,
  importPath,
})
const index = {
  entries: Object.fromEntries(
    [
      story('./src/stories/Button.stories.tsx', 'Button', 'Primary'),
      story('./src/stories/Button.stories.tsx', 'Button', 'Large'),
      story('./src/stories/Card.stories.tsx', 'Card', 'Plain'),
      { type: 'docs', id: 'button--docs', importPath: './src/stories/Button.stories.tsx' },
    ].map((entry) => [entry.id, entry])
  ),
}

const module = (id, ...importers) => ({
  id,
  reasons: importers.map((moduleName) => ({ moduleName })),
})
const stats = {
  modules: [
    module('./src/stories/Button.stories.tsx', '/virtual:/storybook-stories.js'),
    module('./src/stories/Card.stories.tsx', '/virtual:/storybook-stories.js'),
    module('./src/components/button.tsx', './src/stories/Button.stories.tsx', './src/card.tsx'),
    module('./src/card.tsx', './src/stories/Card.stories.tsx'),
    module('./src/index.css', './.storybook/preview.tsx'),
    module('./../../packages/ui/src/utils.ts', './src/components/button.tsx'),
  ],
}

const SOURCE = `
import { Button } from '../components/button'
const meta = { component: Button }
export default meta
const label = '押す'
function Wrapper() { return <Button>{label}</Button> }
export const Primary = { args: { primary: true } }
export const Large = { render: () => <Wrapper /> }
`

function find({ changes, before = {}, after = {} }) {
  return findStoryChanges({
    changes,
    index,
    stats,
    readBefore: (path) => before[path] ?? '',
    readAfter: (path) => after[path] ?? '',
  })
}
const modified = (path) => ({ status: 'M', path, previousPath: path })
const editStories = (edit, before = SOURCE) =>
  find({
    changes: [modified(BUTTON_STORIES)],
    before: { [BUTTON_STORIES]: before },
    after: { [BUTTON_STORIES]: edit(SOURCE) },
  })
const names = (stories) => stories.map(({ name }) => name)

describe('Story のファイルを変えたとき', () => {
  it('新しいファイルの Story は、すべて追加にする', () => {
    const { added, updated } = find({
      changes: [{ status: 'A', path: BUTTON_STORIES, previousPath: null }],
      after: { [BUTTON_STORIES]: SOURCE },
    })

    expect(added).toEqual([
      { id: 'button--primary', title: 'Button', name: 'Primary' },
      { id: 'button--large', title: 'Button', name: 'Large' },
    ])
    expect(updated).toEqual([])
  })

  it('前のファイルにない Story だけを追加にする', () => {
    const { added, updated } = editStories(
      (source) => source,
      SOURCE.replace(/export const Large.*\n/, '')
    )

    expect(names(added)).toEqual(['Large'])
    expect(updated).toEqual([])
  })

  it.each([
    ['Story 自身', (s) => s.replace('primary: true', 'primary: false'), ['Primary']],
    ['Story が間接的に使う値', (s) => s.replace('押す', '送る'), ['Large']],
    [
      '全 Story に掛かる meta',
      (s) => s.replace('{ component: Button }', '{ component: Button, tags: [] }'),
      ['Primary', 'Large'],
    ],
    [
      '改行と字下げだけ',
      (s) => s.replace('{ args: { primary: true } }', '{\n  args: { primary: true }\n}'),
      [],
    ],
  ])('%s を変えたら、それを使う Story だけを更新にする', (_, edit, expected) => {
    expect(names(editStories(edit).updated)).toEqual(expected)
  })
})

describe('変わっていない Story を更新に混ぜない', () => {
  it.each([
    [
      '別の Story のために import を増やした',
      (s) => s.replace('import { Button }', 'import { Button, variants }'),
    ],
    [
      'プロパティ名と同じ名前の値を足した',
      (s) => `${s}\nconst primary = 1\nconst args = 2\nconst component = 3`,
    ],
    [
      '区切りのコメントを変えた',
      (s) => s.replace('export const Primary', '// --- 種類 ---\nexport const Primary'),
    ],
    ['末尾のカンマを足した', (s) => s.replace('primary: true }', 'primary: true, }')],
    [
      'カタログに出ないヘルパーの説明を変えた',
      (s) => s.replace('function Wrapper', '/** 幅をそろえる */\nfunction Wrapper'),
    ],
    ['JSX の中のコメントを足した', (s) => s.replace('{label}', '{/* 文言 */}{label}')],
  ])('%s', (_, edit) => {
    expect(editStories(edit).updated).toEqual([])
  })
})

describe('Story の変更を見落とさない', () => {
  it.each([
    ['文字列の中の空白', (s) => s.replace('押す', '押 す'), ['Large']],
    [
      'カタログに出る説明',
      (s) => s.replace('export const Primary', '/** 主な操作 */\nexport const Primary'),
      ['Primary'],
    ],
  ])('%s', (_, edit, expected) => {
    expect(names(editStories(edit).updated)).toEqual(expected)
  })

  it('タグの付いた説明の本文の違いも見分ける', () => {
    const withDoc = (text) =>
      SOURCE.replace(
        'export const Primary',
        `/**\n * ${text}\n * @summary 要約\n */\nexport const Primary`
      )

    expect(names(editStories(() => withDoc('新しい説明'), withDoc('前の説明')).updated)).toEqual([
      'Primary',
    ])
  })

  it('meta の説明を変えたら、ファイルの全 Story を更新にする', () => {
    const { updated } = editStories((s) => s.replace('const meta', '/** 押せる部品 */\nconst meta'))

    expect(names(updated)).toEqual(['Primary', 'Large'])
  })

  it('import 元だけを変えたら、更新ではなく、影響を受ける側に出す', () => {
    const { updated, affected } = editStories((source) =>
      source.replace('../components/button', '../components/new-button')
    )

    expect(updated).toEqual([])
    expect(affected).toEqual([{ title: 'Button', id: 'button--primary', count: 2 }])
  })

  it('別名で export した Story も、変えたら更新にする', () => {
    const source = 'const impl = { args: { a: 1 } }\nexport { impl as Primary }'

    const { added, updated } = find({
      changes: [modified(BUTTON_STORIES)],
      before: { [BUTTON_STORIES]: `${source}\nexport const Large = {}` },
      after: { [BUTTON_STORIES]: `${source.replace('1', '2')}\nexport const Large = {}` },
    })

    expect(added).toEqual([])
    expect(names(updated)).toEqual(['Primary'])
  })
})

describe('Story 以外のファイルを変えたとき', () => {
  it('それを使うコンポーネントを、変更に近い順に並べる', () => {
    expect(find({ changes: [modified(BUTTON)] }).affected).toEqual([
      { title: 'Button', id: 'button--primary', count: 2 },
      { title: 'Card', id: 'card--plain', count: 1 },
    ])
  })

  it('共有パッケージの変更もたどる', () => {
    const { affected } = find({ changes: [modified('packages/ui/src/utils.ts')] })

    expect(affected.map(({ title }) => title)).toEqual(['Button', 'Card'])
  })

  it('追加か更新として挙げた Story は、影響を受ける側では数えない', () => {
    const { affected } = find({
      changes: [modified(BUTTON), modified(BUTTON_STORIES), modified(CARD_STORIES)],
      before: { [BUTTON_STORIES]: SOURCE, [CARD_STORIES]: '' },
      after: {
        [BUTTON_STORIES]: SOURCE.replace('primary: true', 'primary: false'),
        [CARD_STORIES]: 'export const Plain = {}',
      },
    })

    expect(affected).toEqual([{ title: 'Button', id: 'button--large', count: 1 }])
  })

  it.each([
    ['プレビューが読み込むファイル', `${APP}/src/index.css`],
    ['Storybook の設定', `${APP}/.storybook/main.ts`],
  ])('%s は、全 Story に関わるファイルとして分ける', (_, path) => {
    expect(find({ changes: [modified(path)] })).toMatchObject({ affected: [], shared: [path] })
  })

  it('CSS から @import した CSS も、全 Story に関わるファイルとして扱う', () => {
    const theme = `${APP}/src/theme.css`

    const { shared } = find({
      changes: [modified(theme)],
      after: { [`${APP}/src/index.css`]: "@import 'tailwindcss';\n@import './theme.css';" },
    })

    expect(shared).toEqual([theme])
  })
})

describe('index.ts がまとめて export する部品', () => {
  const FEATURE = `${APP}/src/features/chat`
  const barrelStats = {
    modules: [
      module('./src/stories/Button.stories.tsx', '/virtual:/storybook-stories.js'),
      module('./src/stories/Card.stories.tsx', '/virtual:/storybook-stories.js'),
      module(
        './src/features/chat/index.ts',
        './src/stories/Button.stories.tsx',
        './src/stories/Card.stories.tsx'
      ),
      module('./src/features/chat/Panel.tsx', './src/features/chat/index.ts'),
      module('./src/features/chat/Orphan.tsx', './src/features/chat/index.ts'),
      module(
        './src/features/chat/Label.tsx',
        './src/features/chat/index.ts',
        './src/features/chat/Panel.tsx'
      ),
    ],
  }
  const files = {
    [`${FEATURE}/index.ts`]:
      "export { Panel } from './Panel'\nexport { Orphan } from './Orphan'\nexport { Label } from './Label'",
    [`${FEATURE}/Panel.tsx`]: "import { Label } from './Label'",
    [BUTTON_STORIES]: "import { Panel as P } from '@/features/chat'",
    [CARD_STORIES]: "import { other } from '@/features/chat'",
  }
  const findIn = (path, overrides = {}, stats = barrelStats) =>
    findStoryChanges({
      changes: [modified(path)],
      index,
      stats,
      readBefore: () => '',
      readAfter: (file) => ({ ...files, ...overrides })[file] ?? '',
    })
  const affectedTitles = (...args) => findIn(...args).affected.map(({ title }) => title)

  it('その部品を import しているコンポーネントだけを、影響を受ける側に出す', () => {
    expect(affectedTitles(`${FEATURE}/Panel.tsx`)).toEqual(['Button'])
  })

  it('同じ index.ts の別の部品が中で使っていれば、そこからもたどる', () => {
    expect(affectedTitles(`${FEATURE}/Label.tsx`)).toEqual(['Button'])
  })

  it('export しているだけでどの Story も使わない部品を警告する', () => {
    const orphan = `${FEATURE}/Orphan.tsx`

    expect(findIn(orphan)).toMatchObject({ affected: [], uncovered: [orphan] })
  })

  describe('別の index.ts がさらに export し直しているとき', () => {
    const OUTER = `${APP}/src/features/course/index.ts`
    const nestedStats = {
      modules: [
        module('./src/features/chat/index.ts', './src/features/course/index.ts'),
        module('./src/features/chat/Panel.tsx', './src/features/chat/index.ts'),
        module(
          './src/features/course/index.ts',
          './src/features/chat/index.ts',
          './src/stories/Button.stories.tsx',
          './src/stories/Card.stories.tsx'
        ),
      ],
    }
    const affectedThrough = (reexport) =>
      findIn(
        `${FEATURE}/Panel.tsx`,
        {
          [OUTER]: reexport,
          [BUTTON_STORIES]: "import { Side } from '@/features/course'",
          [CARD_STORIES]: "import { Panel } from '@/features/course'",
        },
        nestedStats
      ).affected.map(({ title }) => title)

    it('付け替えた名前で使っているコンポーネントだけを出す', () => {
      expect(affectedThrough("export { Panel as Side } from '@/features/chat'")).toEqual(['Button'])
    })

    it('ほかの名前しか export し直していなければ、何も出さない', () => {
      expect(affectedThrough("export { Label } from '@/features/chat'")).toEqual([])
    })
  })

  it('default で export し直した部品を使うコンポーネントも出す', () => {
    const titles = affectedTitles(`${FEATURE}/Panel.tsx`, {
      [`${FEATURE}/index.ts`]: "export { default } from './Panel'",
      [BUTTON_STORIES]: "import Panel from '@/features/chat'",
    })

    expect(titles).toEqual(['Button'])
  })

  it('index.ts 自身も部品を使っているなら、使う名前によらず影響を受けるとみなす', () => {
    const titles = affectedTitles(`${FEATURE}/Panel.tsx`, {
      [`${FEATURE}/index.ts`]:
        "import { Panel } from './Panel'\nexport { Panel } from './Panel'\nexport const other = Panel",
    })

    expect(titles).toEqual(['Button', 'Card'])
  })

  it.each([
    ['import * で使う', { [CARD_STORIES]: "import * as chat from '@/features/chat'" }],
    ['動的に import する', { [CARD_STORIES]: "const load = () => import('@/features/chat')" }],
  ])('使う名前が分からない（%s）ときは、影響を受けるとみなす', (_, overrides) => {
    expect(affectedTitles(`${FEATURE}/Panel.tsx`, overrides)).toEqual(['Button', 'Card'])
  })
})

describe('共有パッケージの CSS', () => {
  it('互いに @import していても止まる', () => {
    const theme = `${APP}/src/theme.css`

    const { shared } = find({
      changes: [modified(theme)],
      after: {
        [`${APP}/src/index.css`]: "@import './theme.css';",
        [theme]: "@import './index.css';",
      },
    })

    expect(shared).toEqual([theme])
  })

  it('パッケージ名で @import した CSS も、全 Story に関わるファイルとして扱う', () => {
    const math = 'packages/ui/math.css'

    const { shared } = find({
      changes: [modified(math)],
      after: {
        [`${APP}/src/index.css`]: "@import '@quri/ui/math';\n@import '@quri/ui/unknown';",
        [math]: "/* アプリの CSS で `@import '@quri/ui/math'` する */",
        'packages/ui/package.json': JSON.stringify({ exports: { './math': './math.css' } }),
      },
    })

    expect(shared).toEqual([math])
  })
})

describe('どの Story にも出てこないコンポーネント', () => {
  const orphan = `${APP}/src/features/memo/components/MemoPanel.tsx`

  it.each([
    orphan,
    `${APP}/src/shells/desktop/DesktopShell.tsx`,
    'packages/material-viewer/src/NewViewer.tsx',
  ])('変えたコンポーネントを挙げる: %s', (path) => {
    expect(find({ changes: [modified(path)] }).uncovered).toEqual([path])
  })

  it.each([
    ['削除したもの', { status: 'D', path: orphan, previousPath: orphan }],
    ['テスト', modified(orphan.replace('.tsx', '.test.tsx'))],
    ['ページの組み立て', modified(`${APP}/src/pages/MemoPage.tsx`)],
    ['アプリの組み立て', modified(`${APP}/src/app/AuthGuard.tsx`)],
    ['エントリポイント', modified(`${APP}/src/main.tsx`)],
    ['画面を持たないパッケージ', modified('packages/auth-react/src/OidcAuthProvider.tsx')],
    ['Story に出てくるもの', modified(BUTTON)],
  ])('%s は挙げない', (_, change) => {
    expect(find({ changes: [change] }).uncovered).toEqual([])
  })
})
