import { expect, test } from '@playwright/test'

test('production UI loads locally and responds offline', async ({ page, context, baseURL }, info) => {
  const external: string[] = []
  await context.route('**/*', route => {
    const url = route.request().url()
    if (new URL(url).origin === baseURL) return route.continue()
    external.push(url)
    return route.abort()
  })
  await page.goto('/')
  await expect(page.getByRole('heading')).toHaveText('Offline Developer Toolbox')
  await context.setOffline(true)
  await page.getByRole('button', { name: 'Check interface' }).click()
  await expect(page.getByRole('status')).toHaveText('Interface check passed.')
  await page.screenshot({ path: info.outputPath('verified.png') })
  await page.getByRole('button', { name: 'Reset' }).click()
  await expect(page.getByRole('status')).toHaveText('Ready for a local interface check.')
  expect(external).toEqual([])
})
