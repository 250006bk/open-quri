const MARKER = '<!-- storybook-preview -->'
const AUTHOR = 'github-actions[bot]'
const PAGE_SIZE = 100
// GitHub のコメントの上限
const MAX_BODY_LENGTH = 65536
const MAX_UNFOLDED = 10
const MAX_ITEMS = 50

const compose = (number, ...paragraphs) => ({
  number,
  body: [MARKER, '### UI カタログのプレビュー', ...paragraphs].join('\n\n'),
})

/** 名前はリポジトリの外から見える本文に入るので、Markdown の記号とメンションとして働かないようにする */
const escapeText = (text) =>
  text.replace(/[\\`*_[\]()<>|]/g, String.raw`\$&`).replaceAll('@', '@\u200b')

const limit = (items) => ({ shown: items.slice(0, MAX_ITEMS), omitted: items.length - MAX_ITEMS })

const toList = (lines, omitted) =>
  [...lines, ...(omitted > 0 ? [`ほか ${omitted} 件`] : [])].map((line) => `- ${line}`).join('\n')

function listItems(items, toLine) {
  const { shown, omitted } = limit(items)
  return toList(shown.map(toLine), omitted)
}

function editedSection(heading, stories, toLink) {
  if (stories.length === 0) return []
  const { shown, omitted } = limit(stories)
  const lines = [...Map.groupBy(shown, ({ title }) => title)].map(([title, group]) => {
    const links = group.map(({ id, name }) => toLink(id, name)).join('、')
    return `${escapeText(title)}: ${links}`
  })
  return [`**${heading}（${stories.length} 件）**`, toList(lines, omitted)]
}

function affectedSection(affected, toLink) {
  if (affected.length === 0) return []
  const toLine = ({ id, title, count }) => `${toLink(id, title)}（${count} 件）`
  const folded = affected.slice(MAX_UNFOLDED)
  return [
    `**変更の影響を受けるコンポーネント（${affected.length} 個）**`,
    'ストーリー自体は同じですが、使っている部品が変わりました。変更した部品に近い順です。',
    listItems(affected.slice(0, MAX_UNFOLDED), toLine),
    ...(folded.length > 0
      ? [
          `<details><summary>ほか ${folded.length} 個</summary>`,
          listItems(folded, toLine),
          '</details>',
        ]
      : []),
  ]
}

function filesSection(heading, files) {
  return files.length === 0 ? [] : [heading, listItems(files, (file) => `\`${file}\``)]
}

function storySections(changes, previewUrl) {
  if (changes === null) return []
  const toLink = (id, text) =>
    `[${escapeText(text)}](${previewUrl}?path=/story/${encodeURIComponent(id)})`
  const sections = [
    ...editedSection('追加したストーリー', changes.added, toLink),
    ...editedSection('更新したストーリー', changes.updated, toLink),
    ...affectedSection(changes.affected, toLink),
    ...filesSection(
      '**全ストーリーに関わるファイル**\n\n次の変更は、上に挙げていないストーリーの見た目も変えることがあります。',
      changes.shared
    ),
    ...filesSection(
      '⚠️ **ストーリーのないコンポーネント**\n\n次の変更は、どのストーリーにも出てこないので、カタログでは確かめられません。',
      changes.uncovered
    ),
  ]
  return sections.length > 0 ? sections : ['見た目が変わるストーリーは見つかりませんでした。']
}

function publishedComment({ pullRequest, sha, pageUrl, storyChanges }) {
  const previewUrl = new URL(`pr-${pullRequest}/`, pageUrl)
  const composeWith = (sections) =>
    compose(
      pullRequest,
      `**[プレビューを開く](${previewUrl})**（${sha.slice(0, 7)} の時点）`,
      ...sections,
      'PR を更新すると置き換わり、マージするか閉じると削除されます。'
    )
  const comment = composeWith(storySections(storyChanges, previewUrl))
  return comment.body.length <= MAX_BODY_LENGTH
    ? comment
    : composeWith(['変更が多いので、ストーリーの一覧は省きました。'])
}

const fullComment = ({ pullRequest, site, buildUrl }) =>
  compose(
    pullRequest,
    '**GitHub Pages の容量の上限に達しているため、公開できませんでした。**' +
      (site.previews.includes(pullRequest) ? '前回のプレビューは残っています。' : ''),
    'プレビューのある PR（古い順）:',
    site.previews.map((number, index) => `${index + 1}. #${number}`).join('\n'),
    `いずれかをマージするか閉じると枠が空きます。そのあとこの PR を更新するか、[ビルド](${buildUrl})をすべてのジョブで再実行すると公開されます。`
  )

const failedComment = ({ pullRequest }, step, url) =>
  compose(pullRequest, `**${step}に失敗したため、公開できませんでした。** [ログを見る](${url})`)

const removedComment = (number) =>
  compose(number, 'PR が閉じられたので、プレビューを削除しました。')

function composeResult(run) {
  if (run.pullRequest === null) return []
  if (run.buildConclusion !== 'success') return [failedComment(run, 'ビルド', run.buildUrl)]
  if (run.site?.outcome === 'outdated' || run.site?.outcome === 'none') return []
  if (run.site?.outcome === 'full') return [fullComment(run)]
  if (!run.deployed) return [failedComment(run, 'GitHub Pages への反映', run.publishUrl)]
  return [publishedComment(run)]
}

/** 公開の結果から、PR に付けるコメントを組み立てる。site は、サイトの更新まで進まなかったときは null。storyChanges は、変更を調べていないビルドでは null */
export function composeComments(run) {
  const removed = run.deployed && run.site ? run.site.removed : []
  return [...composeResult(run), ...removed.map(removedComment)]
}

/** PR の更新のたびにコメントが増えないよう、前に付けたものがあれば書き換える */
export async function upsertComment({ fetch, api, token, comment }) {
  const request = async (path, method, payload) => {
    const response = await fetch(`${api}${path}`, {
      method,
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` },
      body: payload && JSON.stringify(payload),
    })
    if (!response.ok) {
      throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`)
    }
    return response.json()
  }

  const findOwn = async (page = 1) => {
    const comments = await request(
      `/issues/${comment.number}/comments?per_page=${PAGE_SIZE}&page=${page}`,
      'GET'
    )
    const own = comments.find(({ user, body }) => user?.login === AUTHOR && body.startsWith(MARKER))
    return own ?? (comments.length < PAGE_SIZE ? undefined : findOwn(page + 1))
  }

  const own = await findOwn()
  const payload = { body: comment.body }
  if (own) await request(`/issues/comments/${own.id}`, 'PATCH', payload)
  else await request(`/issues/${comment.number}/comments`, 'POST', payload)
}
