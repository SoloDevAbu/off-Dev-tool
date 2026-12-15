import { test, expect, type Page, type TestInfo } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test.beforeEach(async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 1200, height: 760 })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const external: string[] = []
  await context.route('**/*', route => {
    if (new URL(route.request().url()).origin === baseURL) return route.continue()
    external.push(route.request().url())
    return route.abort()
  })
  await page.goto('/')
  await expect(page.locator('.home')).toBeVisible()
  await context.setOffline(true)
  expect(external).toEqual([])
})

const operation = (page: Page, value: string) => page.getByLabel('Operation').selectOption(value)
const output = (page: Page) => page.getByLabel('Output editor')
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function open(page: Page, title: string) {
  await page.locator('.tile').filter({ hasText: title }).click()
  await expect(page.locator('h1')).toHaveText(title)
}
async function capture(page: Page, info: TestInfo, name: string) {
  await page.mouse.move(0, 0)
  await page.screenshot({ path: info.outputPath(name + '.png'), animations: 'disabled' })
}
async function download(page: Page, label = 'Export') {
  const pending = page.waitForEvent('download')
  await button(page, label).click()
  const file = await pending
  return readFile(await file.path())
}
async function upload(page: Page, data: string | number[], name = 'input.txt') {
  await page.locator('input[type=file]').setInputFiles({
    name, mimeType: 'application/octet-stream', buffer: typeof data === 'string' ? Buffer.from(data) : Buffer.from(data),
  })
}
async function paste(page: Page, value: string) {
  await page.evaluate(text => navigator.clipboard.writeText(text), value)
  await button(page, 'Paste').click()
}
async function checkCopy(page: Page, expected: string, label = 'Copy') {
  await button(page, label).click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain(expected)
}

test('JSON files, precision, indentation and validation', async ({ page }, info) => {
  await capture(page, info, 'home')
  await open(page, 'JSON Formatter')
  await upload(page, '{"id":9007199254740993,"name":"東京","nested":[true,2]}', 'test.json')
  await expect(output(page)).toContainText('9007199254740993')
  await page.getByLabel('Indentation').selectOption({ label: 'Tabs' })
  await expect(page.locator('.feedback')).toHaveText('Valid JSON')
  await capture(page, info, 'json')
  expect((await download(page)).toString()).toContain('\n\t"id": 9007199254740993')
  await operation(page, 'Minify')
  await expect(output(page)).toContainText('"id":9007199254740993')
  await checkCopy(page, '9007199254740993')
  await paste(page, '{\n "a": }')
  await expect(page.getByRole('alert')).toContainText('Line 2')
  await button(page, 'Clear input').click()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('structural comparison, highlights, folding and report', async ({ page }, info) => {
  await open(page, 'JSON Compare')
  await button(page, 'Load sample').click()
  await expect(page.locator('.added')).toHaveText('1 added')
  await expect(page.locator('.change-removed')).toHaveCount(1)
  await expect(page.locator('.change-added')).toHaveCount(1)
  await expect(page.locator('.change-modified')).toHaveCount(4)
  await capture(page, info, 'compare')
  await checkCopy(page, 'modified', 'Copy comparison')
  const result = JSON.parse((await download(page, 'Export comparison')).toString())
  expect(result.summary).toEqual({ added: 1, removed: 1, modified: 2 })
  const original = page.getByRole('region', { name: 'Original' })
  await original.locator('.cm-foldGutter [title="Fold line"]').first().click()
  await expect(original.locator('.cm-foldPlaceholder')).toBeVisible()
  await original.locator('.cm-foldPlaceholder').click()
  const picker = page.waitForEvent('filechooser')
  await page.getByRole('region', { name: 'Revised' }).getByText('Import').click()
  await (await picker).setFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from('{"b":2,"a":1}') })
  await page.evaluate(() => navigator.clipboard.writeText('{"a":1,"b":2}'))
  await original.getByText('Paste').click()
  await expect(page.locator('.feedback')).toContainText('Identical')
})

test('Base64 manual and automatic conversion with binary round trip', async ({ page }, info) => {
  await open(page, 'Base64')
  await page.getByLabel('Automatic').uncheck()
  await paste(page, 'Hello 🌍')
  await expect(page.getByLabel('Input editor')).toHaveText('Hello 🌍')
  await expect(output(page)).toHaveCount(0)
  await page.keyboard.press('ControlOrMeta+Enter')
  await expect(output(page)).toHaveText('SGVsbG8g8J+MjQ==')
  await checkCopy(page, 'SGVsbG8g8J+MjQ==')
  await page.getByLabel('Automatic').check()
  await page.getByLabel('URL-safe').check()
  await expect(output(page)).toHaveText('SGVsbG8g8J-MjQ')
  await capture(page, info, 'base64')
  await upload(page, [255, 0, 254], 'bytes.bin')
  await expect(output(page)).toHaveText('_wD-')
  await operation(page, 'Decode')
  await upload(page, '_wD-', 'bytes.b64')
  await expect(page.getByText('Binary file ready')).toBeVisible()
  expect(await download(page)).toEqual(Buffer.from([255, 0, 254]))
  await paste(page, '*?')
  await expect(page.getByRole('alert')).toContainText('Invalid Base64')
})

test('URL modes, parsed fields and duplicate parameters', async ({ page }, info) => {
  await open(page, 'URL Encoder')
  await paste(page, 'é &?#')
  await expect(output(page)).toHaveText('%C3%A9%20%26%3F%23')
  await operation(page, 'Decode component')
  await paste(page, '%ZZ')
  await expect(page.getByRole('alert')).toContainText('Malformed')
  await operation(page, 'Parse URL')
  await upload(page, 'https://example.org/a?q=one&q=two#docs')
  await expect(output(page)).toContainText('example.org')
  await capture(page, info, 'url')
  await checkCopy(page, 'docs')
  expect(JSON.parse((await download(page)).toString()).parameters).toHaveLength(2)
})

test('JWT metadata, expiry and private session isolation', async ({ page }, info) => {
  await open(page, 'JWT Decoder')
  await button(page, 'Load sample').click()
  await expect(page.locator('.feedback')).toContainText('Expired')
  await expect(output(page)).toContainText('Issued at')
  await expect(page.getByText(/Signature not verified/)).toBeVisible()
  await capture(page, info, 'jwt')
  await checkCopy(page, 'HS256')
  expect(JSON.parse((await download(page)).toString()).payload.name).toBe('Alex')
  await upload(page, 'invalid.private.value')
  await expect(page.getByRole('alert')).toBeVisible()
  await paste(page, 'private.sensitive.token')
  await expect(page.getByLabel('Input editor')).toHaveText('private.sensitive.token')
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('sensitive')
})

test('UUID batch, per-item copy, export formats and validation', async ({ page }, info) => {
  await open(page, 'UUID Generator')
  await page.getByLabel('UUID version').selectOption('v7')
  await page.getByLabel('Quantity').fill('6')
  await page.getByLabel('Uppercase').check()
  await button(page, 'Generate').click()
  const ids = page.locator('.id-item code')
  await expect(ids).toHaveCount(6)
  await capture(page, info, 'uuid')
  const values = await ids.allTextContents()
  expect(values[0]).toMatch(/^[0-9A-F]{8}-[0-9A-F]{4}-7/)
  await checkCopy(page, values[2], 'Copy UUID 3')
  await checkCopy(page, values[5], 'Copy all')
  expect((await download(page)).toString()).toBe(values.join('\n'))
  await page.getByLabel('JSON', { exact: true }).check()
  expect(JSON.parse((await download(page)).toString())).toEqual(values)
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(values[0])
  await operation(page, 'Validate')
  await upload(page, values[0])
  await expect(output(page)).toContainText('version 7')
  await paste(page, 'bad')
  await expect(page.getByRole('alert')).toContainText('Invalid UUID')
})

test('large JSON keeps the UI responsive and exports the full value', async ({ page }) => {
  await open(page, 'JSON Formatter')
  const raw = JSON.stringify({ text: '界'.repeat(300000) })
  await upload(page, raw, 'large.json')
  await expect(page.locator('.preview').first()).toContainText('8,000')
  await page.keyboard.press('Control+k')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.feedback')).toHaveText('Valid JSON')
  expect(JSON.parse((await download(page)).toString())).toEqual(JSON.parse(raw))
  await button(page, 'Clear input').click()
  await expect(page.getByLabel('Input editor')).toBeVisible()
})
