import fs from 'node:fs/promises'
import path from 'node:path'
import puppeteer from 'puppeteer'

const references = [
  ['linear', 'https://linear.app'],
  ['raycast', 'https://www.raycast.com'],
  ['sapph', 'https://sapph.xyz'],
  ['vercel', 'https://vercel.com'],
  ['awwwards', 'https://www.awwwards.com'],
  ['mobbin', 'https://mobbin.com'],
  ['21st', 'https://21st.dev'],
  ['reactbits', 'https://reactbits.dev'],
  ['magicui', 'https://magicui.design'],
  ['aceternity', 'https://ui.aceternity.com'],
]

const outputDir = path.resolve('runtime/design-references')
await fs.mkdir(outputDir, { recursive: true })
const browser = await puppeteer.launch({ headless: true })
const report = []

try {
  for (const [name, url] of references) {
    const page = await browser.newPage()
    await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 })
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    try {
      const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45_000 })
      await new Promise((resolve) => setTimeout(resolve, 5_000))
      const screenshot = path.join(outputDir, `${name}.png`)
      await page.screenshot({ path: screenshot })
      report.push({ name, url, status: response?.status() || 0, title: await page.title(), screenshot, errors })
      console.log(`captured ${name}: ${response?.status() || 0}`)
    } catch (error) {
      report.push({ name, url, status: 0, error: error.message, errors })
      console.log(`failed ${name}: ${error.message}`)
    } finally {
      await page.close()
    }
  }
} finally {
  await browser.close()
}

await fs.writeFile(path.join(outputDir, 'report.json'), `${JSON.stringify(report, null, 2)}\n`)
