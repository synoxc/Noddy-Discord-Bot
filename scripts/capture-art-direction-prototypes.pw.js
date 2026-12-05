async page => {
  const variants = [
    { id: 1, slug: 'cinematic', interactive: '[data-cine-toggle]' },
    { id: 2, slug: 'playground', interactive: '[data-tool="tickets"]' },
    { id: 3, slug: 'atelier', interactive: '[data-system="moderation"]' },
  ]
  const report = []

  for (const variant of variants) {
    const errors = []
    const onConsole = message => {
      if (message.type() === 'error') errors.push(message.text())
    }
    page.on('console', onConsole)

    try {
      await page.setViewportSize({ width: 1440, height: 1000 })
      const response = await page.goto(`http://127.0.0.1:4310/?v=${variant.id}`, { waitUntil: 'networkidle', timeout: 30_000 })
      await page.waitForSelector(`[data-concept="${variant.slug}"]`, { state: 'visible' })
      await page.waitForTimeout(1_100)
      await page.screenshot({ path: `output/playwright/art-direction-prototypes/${variant.slug}-desktop.png`, type: 'png' })

      await page.locator(variant.interactive).click()
      await page.waitForTimeout(350)
      await page.screenshot({ path: `output/playwright/art-direction-prototypes/${variant.slug}-interaction.png`, type: 'png' })

      const desktop = await page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        viewport: innerWidth,
        height: document.documentElement.scrollHeight,
        brokenImages: [...document.images].filter(image => !image.complete || image.naturalWidth === 0).map(image => image.src),
        activePickerItems: document.querySelectorAll('.proto-picker-item[data-active]').length,
      }))

      await page.setViewportSize({ width: 390, height: 844 })
      await page.goto(`http://127.0.0.1:4310/?v=${variant.id}`, { waitUntil: 'networkidle', timeout: 30_000 })
      await page.waitForSelector(`[data-concept="${variant.slug}"]`, { state: 'visible' })
      await page.waitForTimeout(1_100)
      await page.screenshot({ path: `output/playwright/art-direction-prototypes/${variant.slug}-mobile.png`, type: 'png' })

      const mobile = await page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        viewport: innerWidth,
        height: document.documentElement.scrollHeight,
        brokenImages: [...document.images].filter(image => !image.complete || image.naturalWidth === 0).map(image => image.src),
        activePickerItems: document.querySelectorAll('.proto-picker-item[data-active]').length,
      }))

      report.push({ variant: variant.slug, status: response?.status() || null, desktop, mobile, errors })
    } finally {
      page.off('console', onConsole)
    }
  }

  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('http://127.0.0.1:4310/?v=1', { waitUntil: 'networkidle' })
  await page.keyboard.press('ArrowRight')
  await page.waitForSelector('[data-concept="playground"]')
  await page.keyboard.press('3')
  await page.waitForSelector('[data-concept="atelier"]')
  await page.keyboard.press('r')

  return { report, pickerKeyboard: true, finalUrl: page.url() }
}
