import { expect, test } from '@playwright/test'

test.use({ deviceScaleFactor: 1.5, reducedMotion: 'reduce' })

test('all tools fit compact, intermediate and wide windows at 150% scaling', async ({ page }, info) => {
  test.setTimeout(90000)
  await page.goto('/')
  await page.locator('.tile').first().waitFor()
  const titles = await page.locator('.tile strong').allTextContents()
  expect(titles.length).toBeGreaterThanOrEqual(41)
  const overflow: string[] = []
  for (const [width, height] of [[520, 460], [960, 640], [1440, 900]]) {
    await page.setViewportSize({ width, height })
    for (const title of titles) {
      await page.locator('nav').getByRole('button', { name: title, exact: true }).dispatchEvent('click')
      await page.locator('.panels').waitFor()
      const clipped = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>(
        'html, header, .toolbar, .panel-head, .panel-foot, .tool-options'
      )].filter(el => el.scrollWidth > el.clientWidth + 2).map(el => el.className || el.tagName))
      if (clipped.length) overflow.push(width + ' ' + title + ' ' + clipped.join(', '))
    }
  }
  for (const title of ['Favorites', 'Recent']) {
    await page.locator('nav').getByRole('button', { name: title, exact: true }).click()
    await expect(page.locator('h1')).toHaveText(title)
    await page.screenshot({path: info.outputPath(title + '.png')})
  }
  expect(overflow).toEqual([])
})
