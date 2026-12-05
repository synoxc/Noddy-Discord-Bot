async page => {
  const references = [
    ['active-theory', 'https://activetheory.net'],
    ['lusion', 'https://lusion.co'],
    ['bruno-simon', 'https://bruno-simon.com'],
    ['studio-freight', 'https://studiofreight.com'],
    ['immersive-g', 'https://immersive-g.com'],
    ['awwwards', 'https://www.awwwards.com'],
    ['siteinspire', 'https://www.siteinspire.com'],
    ['godly', 'https://godly.website'],
    ['lapa-ninja', 'https://www.lapa.ninja'],
  ]
  const report = []

  for (const [slug, url] of references) {
    const consoleErrors = []
    const onConsole = message => {
      if (message.type() === 'error') consoleErrors.push(message.text())
    }
    page.on('console', onConsole)

    try {
      await page.setViewportSize({ width: 1440, height: 1000 })
      const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45_000 })
      await page.waitForTimeout(4_000)

      const accept = page.getByRole('button', { name: /accept|agree|allow all|aceitar|tout accepter/i }).first()
      if (await accept.isVisible({ timeout: 800 }).catch(() => false)) {
        await accept.click({ timeout: 2_000 }).catch(() => {})
        await page.waitForTimeout(500)
      }

      await page.screenshot({
        path: `output/playwright/art-direction-references/${slug}-desktop.png`,
        type: 'png',
      })

      await page.mouse.move(1080, 420)
      await page.mouse.wheel(0, 700)
      await page.waitForTimeout(1_600)
      await page.screenshot({
        path: `output/playwright/art-direction-references/${slug}-motion.png`,
        type: 'png',
      })

      await page.setViewportSize({ width: 390, height: 844 })
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45_000 })
      await page.waitForTimeout(3_000)
      await page.screenshot({
        path: `output/playwright/art-direction-references/${slug}-mobile.png`,
        type: 'png',
      })

      const evidence = await page.evaluate(() => {
        const getText = element => element?.textContent?.replace(/\s+/g, ' ').trim() || ''
        const bodyStyle = getComputedStyle(document.body)
        const headings = [...document.querySelectorAll('h1, h2')].slice(0, 8).map(getText).filter(Boolean)
        const fonts = [...document.querySelectorAll('h1, h2, p, a')]
          .slice(0, 80)
          .map(element => getComputedStyle(element).fontFamily)
          .filter((value, index, all) => value && all.indexOf(value) === index)
          .slice(0, 8)
        const animated = [...document.getAnimations()].map(animation => ({
          playState: animation.playState,
          duration: animation.effect?.getTiming?.().duration ?? null,
        }))
        return {
          title: document.title,
          finalUrl: location.href,
          viewport: { width: innerWidth, height: innerHeight },
          pageHeight: document.documentElement.scrollHeight,
          bodyBackground: bodyStyle.backgroundColor,
          bodyColor: bodyStyle.color,
          headings,
          fonts,
          animationCount: animated.length,
          runningAnimations: animated.filter(item => item.playState === 'running').length,
          canvases: document.querySelectorAll('canvas').length,
          videos: document.querySelectorAll('video').length,
          svgs: document.querySelectorAll('svg').length,
          images: document.images.length,
          fixedElements: [...document.querySelectorAll('body *')].filter(element => getComputedStyle(element).position === 'fixed').length,
        }
      })

      report.push({ slug, requestedUrl: url, status: response?.status() || null, ok: true, consoleErrors: consoleErrors.slice(0, 10), ...evidence })
    } catch (error) {
      report.push({ slug, requestedUrl: url, ok: false, error: String(error), finalUrl: page.url(), consoleErrors: consoleErrors.slice(0, 10) })
    } finally {
      page.off('console', onConsole)
    }
  }

  return report
}
