const MARKER = '<!-- storybook-preview -->'
const AUTHOR = 'github-actions[bot]'
const PAGE_SIZE = 100

const compose = (number, ...paragraphs) => ({
  number,
  body: [MARKER, '### UI カタログのプレビュー', ...paragraphs].join('\n\n'),
})

function publishedComment({ pullRequest, sha, pageUrl }) {
  const previewUrl = new URL(`pr-${pullRequest}/`, pageUrl)
  return compose(
    pullRequest,
    `**[プレビューを開く](${previewUrl})**（${sha.slice(0, 7)} の時点）`,
    'PR を更新すると置き換わり、マージするか閉じると削除されます。'
  )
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

/** 公開の結果から、PR に付けるコメントを組み立てる。site は、サイトの更新まで進まなかったときは null */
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
