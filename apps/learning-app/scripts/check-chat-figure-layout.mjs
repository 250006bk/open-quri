import assert from 'node:assert/strict'
import path from 'node:path'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { chromium } from 'playwright-core'
import { quriFigureExamples } from '../src/components/ui/chat-figure/chat-figure.fixtures.ts'

const appRoot = fileURLToPath(new URL('..', import.meta.url))
const figureCount = Object.keys(quriFigureExamples).length
const server = await createServer({
  configFile: path.join(appRoot, 'vite.config.ts'),
  root: appRoot,
  server: { host: '127.0.0.1', port: 0 },
})
const WIDTHS = [320, 375, 390, 1280]

/** 画面の中で、図の右端、枠で切れた文字、重なった文字を測る。 */
const measureFigures = () => {
  const bubble = document.querySelector('[data-slot="chat-message-bubble"]')
  const figures = [...bubble.querySelectorAll('figure')].map((figure) => {
    const box = figure.getBoundingClientRect()
    const title = figure.querySelector('div > div')?.textContent ?? ''
    const svgs = [...figure.querySelectorAll('svg')].filter((svg) => svg.querySelector('text'))
    const clipped = []
    const overlaps = []
    for (const svg of svgs) {
      const frame = svg.getBoundingClientRect()
      const texts = [...svg.querySelectorAll('text')]
        .filter((text) => text.textContent.trim())
        .map((text) => ({ label: text.textContent.trim(), rect: text.getBoundingClientRect() }))
      for (const { label, rect } of texts) {
        if (
          rect.left < frame.left - 1 ||
          rect.right > frame.right + 1 ||
          rect.top < frame.top - 1 ||
          rect.bottom > frame.bottom + 1
        )
          clipped.push(label)
      }
      // 文字が 2px 以上重なると読めなくなる
      texts.forEach((a, i) =>
        texts.slice(i + 1).forEach((b) => {
          const x = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left)
          const y = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top)
          if (x > 2 && y > 2) overlaps.push(`${a.label} / ${b.label}`)
        })
      )
    }
    return { title, right: box.right, clipped, overlaps }
  })
  return {
    width: innerWidth,
    pageWidth: document.documentElement.scrollWidth,
    bubbleRight: bubble.getBoundingClientRect().right,
    figures,
  }
}

let browser
const errors = []
try {
  browser = await chromium.launch(
    process.env.CHROMIUM_EXECUTABLE_PATH
      ? { executablePath: process.env.CHROMIUM_EXECUTABLE_PATH }
      : {}
  )
  await server.listen()
  const baseUrl = server.resolvedUrls.local[0]
  const evidenceDir = process.env.FIGURE_LAYOUT_EVIDENCE_DIR
  if (evidenceDir) await mkdir(evidenceDir, { recursive: true })

  /** 幅ごとに別のページを開いて測る。 */
  const measureAt = async (width) => {
    const page = await browser.newPage({ viewport: { width, height: 844 } })
    page.on('pageerror', (error) => errors.push(`${width}px: ${error.message}`))
    await page.goto(`${baseUrl}scripts/fixtures/chat-figure.html`, {
      waitUntil: 'domcontentloaded',
      timeout: 90_000,
    })
    // 図は読み込みを後回しにしているので、すべての図が描かれるまで待つ
    await page.waitForFunction(
      (count) => document.querySelectorAll('figure svg').length >= count,
      figureCount,
      { timeout: 90_000 }
    )
    await page.evaluate(() => document.fonts.ready)
    const result = await page.evaluate(measureFigures)
    if (evidenceDir) {
      await page.screenshot({ path: `${evidenceDir}/figures-${width}.png`, fullPage: true })
    }
    await page.close()
    return result
  }
  const results = await Promise.all(WIDTHS.map(measureAt))
  if (evidenceDir) {
    await writeFile(`${evidenceDir}/measurements.json`, JSON.stringify(results, null, 2))
  }

  for (const result of results) {
    const { width } = result
    assert.equal(result.figures.length, figureCount, `${width}px: すべての図を描画する`)
    assert(result.pageWidth <= width + 1, `${width}px: ページが横にはみ出した`)
    for (const figure of result.figures) {
      assert(
        figure.right <= result.bubbleRight + 1,
        `${width}px: 「${figure.title}」が本文からはみ出した`
      )
      assert.deepEqual(figure.clipped, [], `${width}px: 「${figure.title}」の文字が図の枠で切れた`)
      assert.deepEqual(figure.overlaps, [], `${width}px: 「${figure.title}」の文字が重なった`)
    }
  }
  assert.deepEqual(errors, [], 'ブラウザに実行時エラーがない')
  console.log(`${figureCount} 個の図を ${results.length} つの幅で確かめた`)
} finally {
  try {
    await browser?.close()
  } finally {
    await server.close()
  }
}
