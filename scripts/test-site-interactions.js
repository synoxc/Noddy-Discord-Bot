import assert from 'node:assert/strict'
import puppeteer from 'puppeteer'

const baseUrl = process.env.NODDY_SITE_URL || 'http://127.0.0.1:3000'
const browser = await puppeteer.launch({ headless: true })

try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 900 })
  await page.goto(`${baseUrl}/#inicio`, { waitUntil: 'networkidle0' })

  await page.click('[data-lab="moderacao"]')
  await page.waitForFunction(() => document.querySelector('#lab-panel')?.textContent?.includes('Uma regra antes de uma punição'))
  assert.equal(await page.$eval('[data-lab="moderacao"]', (element) => element.getAttribute('aria-selected')), 'true')

  await page.click('.demo-replay')
  await page.waitForFunction(() => document.querySelector('.hero-demo')?.classList.contains('demo-playing'))
  assert.equal(await page.$eval('.hero-demo', (element) => element.classList.contains('demo-playing')), true)

  await page.goto(`${baseUrl}/#comandos`, { waitUntil: 'networkidle0' })
  await page.type('#command-search', 'banimentos')
  assert.equal(await page.$$eval('.command-list article:not([hidden])', (rows) => rows.length), 1)
  await page.click('[data-category="Segurança"]')
  assert.equal(await page.$$eval('.command-list article:not([hidden])', (rows) => rows.length), 1)

  await page.setViewport({ width: 1024, height: 768 })
  await page.goto(`${baseUrl}/#inicio`, { waitUntil: 'networkidle0' })
  await page.click('.menu-toggle')
  assert.equal(await page.$eval('#mobile-menu', (element) => element.hidden), false)
  assert.equal(await page.$eval('.menu-toggle', (element) => element.getAttribute('aria-expanded')), 'true')
  await page.keyboard.press('Escape')
  assert.equal(await page.$eval('#mobile-menu', (element) => element.hidden), true)
  assert.equal(await page.$eval('.menu-toggle', (element) => document.activeElement === element), true)

  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await page.reload({ waitUntil: 'networkidle0' })
  assert.equal(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), true)
  assert.equal(await page.$eval('.scene-entrance', (element) => getComputedStyle(element).opacity), '1')

  console.log('Interações validadas: laboratório, replay, pesquisa, filtros, menu, Escape e movimento reduzido.')
} finally {
  await browser.close()
}
