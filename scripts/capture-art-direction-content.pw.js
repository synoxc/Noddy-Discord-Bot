async page => {
  const variants = [
    { id: 1, name: 'cinematic' },
    { id: 2, name: 'playground' },
    { id: 3, name: 'atelier' },
  ]
  const results = []
  const currentUrl = page.url()
  const baseUrl = currentUrl.startsWith('http')
    ? new URL(currentUrl).origin
    : 'http://127.0.0.1:4310'

  for (const viewport of [{ label: 'desktop', width: 1440, height: 1000 }, { label: 'mobile', width: 390, height: 844 }]) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })

    for (const variant of variants) {
      const errors = []
      const onConsole = message => {
        if (message.type() === 'error') errors.push(message.text())
      }
      page.on('console', onConsole)

      try {
        await page.goto(`${baseUrl}/?v=${variant.id}&content-check=1`, { waitUntil: 'networkidle', timeout: 30_000 })
        await page.waitForSelector(`[data-concept="${variant.name}"]`, { state: 'visible' })
        await page.locator('.story-intro').screenshot({ path: `output/playwright/art-direction-content/${variant.name}-${viewport.label}-intro.png` })
        await page.locator('.story-systems').screenshot({ path: `output/playwright/art-direction-content/${variant.name}-${viewport.label}-systems.png` })
        await page.locator('.story-command').screenshot({ path: `output/playwright/art-direction-content/${variant.name}-${viewport.label}-command.png` })
        await page.locator('.story-safety').screenshot({ path: `output/playwright/art-direction-content/${variant.name}-${viewport.label}-safety.png` })
        await page.locator('[data-story-mode="support"]').click()
        await page.locator('.story-command').screenshot({ path: `output/playwright/art-direction-content/${variant.name}-${viewport.label}-command-support.png` })

        const metrics = await page.evaluate(() => ({
          pageHeight: document.documentElement.scrollHeight,
          horizontalOverflow: document.documentElement.scrollWidth - innerWidth,
          storySections: document.querySelectorAll('.product-story > section').length,
          systemRows: document.querySelectorAll('.story-system-row').length,
          activeStoryModes: document.querySelectorAll('[data-story-mode][data-active]').length,
          brokenImages: [...document.images].filter(image => !image.complete || image.naturalWidth === 0).length,
        }))
        results.push({ variant: variant.name, viewport: viewport.label, ...metrics, errors })
      } finally {
        page.off('console', onConsole)
      }
    }
  }

  const failures = results.filter(result =>
    result.horizontalOverflow > 0
    || result.storySections !== 5
    || result.systemRows !== 6
    || result.activeStoryModes !== 1
    || result.brokenImages > 0
    || result.errors.length > 0
  )
  if (failures.length) throw new Error(`Content validation failed: ${JSON.stringify(failures)}`)
  return results
}
