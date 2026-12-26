import { appendFileSync } from 'node:fs'
import { SITE_LIMIT_BYTES, updateSite } from './site.mjs'

const { SITE_DIR, OPEN_PULL_REQUESTS, BUILD, GITHUB_OUTPUT } = process.env

const { changed, ...site } = updateSite({
  siteDir: SITE_DIR,
  openPullRequests: JSON.parse(OPEN_PULL_REQUESTS),
  build: JSON.parse(BUILD),
  limitBytes: SITE_LIMIT_BYTES,
})
console.log({ changed, ...site })
appendFileSync(GITHUB_OUTPUT, `changed=${changed}\nsite=${JSON.stringify(site)}\n`)
