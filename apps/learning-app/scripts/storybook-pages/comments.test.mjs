// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { composeComments, upsertComment } from './comments.mjs'

const base = {
  pullRequest: 12,
  sha: '0123456789abcdef',
  buildConclusion: 'success',
  site: { outcome: 'published', previews: [3, 12], removed: [] },
  deployed: true,
  storyChanges: null,
  pageUrl: 'https://example.test/catalog/',
  buildUrl: 'https://example.test/build',
  publishUrl: 'https://example.test/publish',
}

describe('composeComments', () => {
  it('公開できたら、プレビューの URL とコミットを知らせる', () => {
    const [comment, ...rest] = composeComments(base)

    expect(rest).toEqual([])
    expect(comment.number).toBe(12)
    expect(comment.body).toContain('https://example.test/catalog/pr-12/')
    expect(comment.body).toContain('0123456')
  })

  describe('Story の変更', () => {
    const none = { added: [], updated: [], affected: [], shared: [], uncovered: [] }
    const bodyWith = (storyChanges) =>
      composeComments({ ...base, storyChanges: { ...none, ...storyChanges } })[0].body
    const story = (title, name) => ({ id: `${title}--${name}`.toLowerCase(), title, name })
    const link = (id) => `https://example.test/catalog/pr-12/?path=/story/${id}`

    it('追加と更新を分け、コンポーネントごとに各 Story へ直接リンクする', () => {
      const body = bodyWith({
        added: [story('Button', 'Primary'), story('Button', 'Large')],
        updated: [story('Card', 'Plain')],
      })

      expect(body).toContain(
        `**追加したストーリー（2 件）**\n\n- Button: [Primary](${link('button--primary')})、[Large](${link('button--large')})`
      )
      expect(body).toContain(
        `**更新したストーリー（1 件）**\n\n- Card: [Plain](${link('card--plain')})`
      )
    })

    it('影響を受けるコンポーネントは件数を添え、11 個目からは折りたたむ', () => {
      const affected = Array.from({ length: 12 }, (_, i) => ({
        title: `C${i}`,
        id: `c${i}--a`,
        count: i + 1,
      }))

      const [visible, folded] = bodyWith({ affected }).split('<details>')

      expect(visible).toContain(`- [C9](${link('c9--a')})（10 件）`)
      expect(visible).not.toContain('C10')
      expect(folded).toContain('ほか 2 個')
      expect(folded).toContain(`- [C11](${link('c11--a')})（12 件）`)
    })

    it('全ストーリーに関わるファイルと、ストーリーのないコンポーネントを知らせる', () => {
      const body = bodyWith({ shared: ['src/index.css'], uncovered: ['src/Memo.tsx'] })

      expect(body).toContain('- `src/index.css`')
      expect(body).toContain('⚠️')
      expect(body).toContain('- `src/Memo.tsx`')
    })

    it('何にも影響しないなら、そう伝える', () => {
      expect(bodyWith({})).toContain('見た目が変わるストーリーは見つかりませんでした')
    })

    it('GitHub のコメントの上限を超えないよう、多すぎる一覧は省く', () => {
      const stories = Array.from({ length: 2000 }, (_, i) =>
        story('Screens/ChatScreen', `State${i}`)
      )
      const affected = stories.map(({ id, title }) => ({ id, title, count: 1 }))
      const files = stories.map(({ id }) => `apps/learning-app/src/features/${id}.tsx`)

      const body = bodyWith({
        added: stories,
        updated: stories,
        affected,
        shared: files,
        uncovered: files,
      })

      expect(body.length).toBeLessThanOrEqual(65536)
      expect(body).toContain('- ほか 1950 件')
    })

    it('名前が長くて上限を超えるときは、一覧を省いて URL だけを知らせる', () => {
      const long = 'とても長い日本語の名前'.repeat(10)
      const added = Array.from({ length: 50 }, (_, i) => story(long, `${long}${i}`))

      const body = bodyWith({ added })

      expect(body.length).toBeLessThanOrEqual(65536)
      expect(body).toContain('**[プレビューを開く](https://example.test/catalog/pr-12/)**')
      expect(body).toContain('変更が多いので、ストーリーの一覧は省きました')
    })

    it('名前に含まれる記号で、リンクやメンションを作らせない', () => {
      const body = bodyWith({ added: [{ id: 'x--y', title: '@team', name: '[a](b)' }] })

      expect(body).not.toContain('@team')
      expect(body).toContain('[\\[a\\]\\(b\\)]')
    })
  })

  it('上限に達していたら、プレビューのある PR を古い順に並べ、再実行の入口を示す', () => {
    const [comment] = composeComments({
      ...base,
      site: { outcome: 'full', previews: [3, 10], removed: [] },
      deployed: false,
    })

    expect(comment.body).toContain('上限')
    expect(comment.body).toContain('1. #3\n2. #10')
    expect(comment.body).toContain('https://example.test/build')
  })

  it('上限に達していても前のプレビューが残っているなら、それを伝える', () => {
    const [comment] = composeComments({
      ...base,
      site: { outcome: 'full', previews: [3, 12], removed: [] },
      deployed: false,
    })

    expect(comment.body).toContain('前回のプレビューは残っています')
  })

  it.each(['failure', 'timed_out'])(
    'ビルドが %s で終わったら、ビルドのログを示す',
    (buildConclusion) => {
      const [comment] = composeComments({
        ...base,
        buildConclusion,
        site: null,
        deployed: false,
      })

      expect(comment.body).toContain('失敗')
      expect(comment.body).toContain('https://example.test/build')
    }
  )

  it.each([
    ['サイトの更新', null],
    ['Pages への反映', base.site],
  ])('%s に失敗したら、公開のログを示す', (_, site) => {
    const [comment] = composeComments({ ...base, site, deployed: false })

    expect(comment.body).toContain('失敗')
    expect(comment.body).toContain('https://example.test/publish')
  })

  it('古くなったビルドは知らせない', () => {
    expect(
      composeComments({
        ...base,
        site: { outcome: 'outdated', previews: [], removed: [] },
        deployed: false,
      })
    ).toEqual([])
  })

  it('main の公開では、削除したプレビューの PR にだけ知らせる', () => {
    const comments = composeComments({
      ...base,
      pullRequest: null,
      site: { outcome: 'published', previews: [], removed: [3, 4] },
    })

    expect(comments.map(({ number }) => number)).toEqual([3, 4])
    expect(comments[0].body).toContain('削除しました')
  })
})

describe('upsertComment', () => {
  const comment = { number: 12, body: '<!-- storybook-preview -->\n新しい本文' }
  const respond = (body) => ({ ok: true, json: async () => body })
  const send = (fetch) =>
    upsertComment({ fetch, api: 'https://api.test/repos/o/r', token: 't', comment })

  it('前に付けた自分のコメントがあれば書き換える', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        respond([
          { id: 1, user: { login: 'someone' }, body: '<!-- storybook-preview --> 引用' },
          { id: 2, user: { login: 'github-actions[bot]' }, body: '<!-- storybook-preview -->' },
        ])
      )
      .mockResolvedValueOnce(respond({}))

    await send(fetch)

    const [url, options] = fetch.mock.calls[1]
    expect(url).toBe('https://api.test/repos/o/r/issues/comments/2')
    expect(options.method).toBe('PATCH')
    expect(JSON.parse(options.body)).toEqual({ body: comment.body })
  })

  it('2 ページ目にある自分のコメントも見つける', async () => {
    const others = Array.from({ length: 100 }, (_, id) => ({
      id,
      user: { login: 'someone' },
      body: '',
    }))
    const mine = { id: 200, user: { login: 'github-actions[bot]' }, body: comment.body }
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(respond(others))
      .mockResolvedValueOnce(respond([mine]))
      .mockResolvedValueOnce(respond({}))

    await send(fetch)

    expect(fetch.mock.calls[2][0]).toBe('https://api.test/repos/o/r/issues/comments/200')
  })

  it('まだコメントがなければ新しく付ける', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(respond([])).mockResolvedValueOnce(respond({}))

    await send(fetch)

    const [url, options] = fetch.mock.calls[1]
    expect(url).toBe('https://api.test/repos/o/r/issues/12/comments')
    expect(options.method).toBe('POST')
  })

  it('API が失敗したら止める', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: false, status: 403, text: async () => 'denied' })

    await expect(send(fetch)).rejects.toThrow('403')
  })
})
