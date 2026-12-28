import { existsSync, readFileSync } from 'node:fs'
import { composeComments, upsertComment } from './comments.mjs'

const { env } = process

const comments = composeComments({
  pullRequest: env.PULL_REQUEST ? Number(env.PULL_REQUEST) : null,
  sha: env.HEAD_SHA,
  buildConclusion: env.BUILD_CONCLUSION,
  site: env.SITE ? JSON.parse(env.SITE) : null,
  deployed: env.DEPLOY_RESULT === 'success',
  storyChanges: existsSync(env.STORY_CHANGES_PATH)
    ? JSON.parse(readFileSync(env.STORY_CHANGES_PATH, 'utf8'))
    : null,
  pageUrl: env.PAGE_URL,
  buildUrl: env.BUILD_URL,
  publishUrl: env.PUBLISH_URL,
})
for (const comment of comments) {
  await upsertComment({
    fetch,
    api: `${env.GITHUB_API_URL}/repos/${env.GITHUB_REPOSITORY}`,
    token: env.GITHUB_TOKEN,
    comment,
  })
  console.log(`#${comment.number} にコメントしました`)
}
