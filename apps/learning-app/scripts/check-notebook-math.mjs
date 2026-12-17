import assert from 'node:assert/strict'
import path from 'node:path'
import { createServer } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const appRoot = fileURLToPath(new URL('..', import.meta.url))
const server = await createServer({
  configFile: path.join(appRoot, 'vite.config.ts'),
  root: appRoot,
  server: { host: '127.0.0.1', port: 0 },
})
let browser
const launchBrowser = () =>
  chromium.launch(
    process.env.CHROMIUM_EXECUTABLE_PATH
      ? { executablePath: process.env.CHROMIUM_EXECUTABLE_PATH }
      : {}
  )
const errors = []
const results = []
try {
  browser = await launchBrowser()
  await server.listen()
  const baseUrl = server.resolvedUrls.local[0]
  const page = await browser.newPage()
  page.on('pageerror', (error) => errors.push(error.message))
  // app は KaTeX の CSS を読む実アプリ、plain は読まないアプリ。どちらでも数式が 1 回だけ見える必要がある
  for (const host of ['app', 'plain']) {
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 844 })
      await page.goto(`${baseUrl}scripts/fixtures/notebook-math.html?host=${host}`, {
        waitUntil: 'domcontentloaded',
        timeout: 90_000,
      })
      await page
        .locator('.ipynb-renderer-root .katex')
        .first()
        .waitFor({ state: 'attached', timeout: 90_000 })
      await page.evaluate(() => document.fonts.ready)
      const result = await page.evaluate(() => {
        const box = (element) => {
          const rect = element.getBoundingClientRect()
          return { width: rect.width, height: rect.height }
        }
        const formulas = [...document.querySelectorAll('.ipynb-renderer-root .katex')].map(
          (formula) => ({
            display: Boolean(formula.closest('.katex-display')),
            html: box(formula.querySelector('.katex-html')),
            mathml: box(formula.querySelector('.katex-mathml')),
          })
        )
        const displayFormula = document.querySelector('.ipynb-renderer-root .katex-display')
        const overflowingAncestors = []
        let scrolled = 0
        let displayScrollWidth = 0
        let displayClientWidth = 0
        if (displayFormula) {
          // 横スクロールの可否を測るため末尾へ動かす。測り終えたら戻す
          displayScrollWidth = displayFormula.scrollWidth
          displayClientWidth = displayFormula.clientWidth
          displayFormula.scrollLeft = displayFormula.scrollWidth
          scrolled = displayFormula.scrollLeft
          displayFormula.scrollLeft = 0
          for (
            let element = displayFormula.parentElement;
            element && element !== document.documentElement;
            element = element.parentElement
          ) {
            if (element.scrollWidth > element.clientWidth + 1)
              overflowingAncestors.push({
                tag: element.tagName,
                className: String(element.className),
                scrollWidth: element.scrollWidth,
                clientWidth: element.clientWidth,
              })
          }
        }
        return {
          host: new URLSearchParams(location.search).get('host'),
          width: innerWidth,
          pageWidth: document.documentElement.scrollWidth,
          formulas,
          overflowingAncestors,
          displayScrollWidth,
          displayClientWidth,
          scrolled,
        }
      })
      results.push(result)
      if (process.env.NOTEBOOK_MATH_EVIDENCE_DIR) {
        await mkdir(process.env.NOTEBOOK_MATH_EVIDENCE_DIR, { recursive: true })
        await page.screenshot({
          path: `${process.env.NOTEBOOK_MATH_EVIDENCE_DIR}/notebook-math-${host}-${width}.png`,
          fullPage: true,
        })
        await writeFile(
          `${process.env.NOTEBOOK_MATH_EVIDENCE_DIR}/measurements.json`,
          JSON.stringify(results, null, 2)
        )
      }
      const label = `${host} ${width}px`
      assert.equal(result.formulas.length, 4, `${label}: 数式が 4 個描画されていない`)
      assert.equal(
        result.formulas.filter((formula) => formula.display).length,
        1,
        `${label}: 別行立ての数式が 1 個描画されていない`
      )
      for (const formula of result.formulas) {
        assert(formula.html.width > 0 && formula.html.height > 0, `${label}: 数式が表示されない`)
        assert(
          formula.mathml.width <= 1 && formula.mathml.height <= 1,
          `${label}: 数式が二重に表示された`
        )
      }
      assert(result.pageWidth <= width + 1, `${label}: ページが横にはみ出した`)
      assert.deepEqual(
        result.overflowingAncestors,
        [],
        `${label}: 長い数式が教材の表示領域を横に押し広げた`
      )
      if (result.displayScrollWidth > result.displayClientWidth + 1)
        assert(result.scrolled > 0, `${label}: 長い数式を横スクロールできない`)
      if (width < 400)
        assert(
          result.displayScrollWidth > result.displayClientWidth + 1 && result.scrolled > 0,
          `${label}: 長い数式を横スクロールできない`
        )
    }
  }
  assert.deepEqual(errors, [], 'ブラウザに実行時エラーがない')
  console.log(JSON.stringify(results, null, 2))
} finally {
  try {
    await browser?.close()
  } finally {
    await server.close()
  }
}
