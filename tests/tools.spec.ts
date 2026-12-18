import { test, expect, type Page, type TestInfo } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test.beforeEach(async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 1200, height: 760 })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const external: string[] = []
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === baseURL) {
      // Resolve bundled lazy chunks from disk just as Tauri does, even offline.
      if (/^\/assets\/[\w.-]+$/.test(url.pathname)) return route.fulfill({ path: 'dist' + url.pathname })
      return route.continue()
    }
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

for (const [id, title] of [['password', 'Password Generator'], ['random', 'Random String Generator'], ['ulid', 'ULID Generator']]) {
  test(title + ' generation, copy and export', async ({ page }, info) => {
    await open(page, title)
    await page.getByLabel('Quantity').fill('4')
    if (id === 'password') await page.getByLabel('Exclude ambiguous').check()
    if (id === 'random') await page.getByLabel('Character set').selectOption('Hexadecimal')
    if (id === 'ulid') await page.getByLabel('Monotonic').check()
    await button(page, 'Generate').click()
    const list = page.locator('.id-item code')
    await expect(list).toHaveCount(4)
    const values = await list.allTextContents()
    if (id === 'random') expect(values[0]).toMatch(/^[0-9a-f]{20}$/)
    if (id === 'password') await expect(page.locator('.feedback')).toContainText('bits')
    if (id === 'ulid') expect(values).toEqual([...values].sort())
    await capture(page, info, id)
    await checkCopy(page, values[0], 'Copy all')
    expect((await download(page)).toString()).toBe(values.join('\n'))
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(values[0])
    if (id === 'ulid') {
      await operation(page, 'Validate')
      await paste(page, values[0])
      await expect(output(page)).toContainText('UTC timestamp')
    } else {
      await page.getByLabel('Quantity').fill('0')
      await button(page, 'Generate').click()
      await expect(page.getByRole('alert')).toContainText('Quantity')
    }
  })
}

test('Hash Generator verifies text and a binary file above the normal import limit', async ({ page }, info) => {
  await open(page, 'Hash Generator')
  await button(page, 'Load sample').click()
  const digest = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
  await expect(output(page)).toHaveText(digest)
  await page.getByLabel('Expected checksum').fill(digest)
  await expect(page.locator('.feedback')).toContainText('Verified match')
  await capture(page, info, 'hash')
  await page.getByLabel('Algorithm').selectOption('MD5')
  await expect(page.getByText(/Legacy · Insecure/)).toBeVisible()
  await expect(output(page)).toHaveText('900150983cd24fb0d6963f7d28e17f72')
  const buffer = Buffer.alloc(3145728, 255)
  await page.locator('input[type=file]').setInputFiles({ name: 'fixture.bin', buffer, mimeType: 'application/octet-stream' })
  const { createHash } = await import('node:crypto')
  await expect(output(page)).toHaveText(createHash('md5').update(buffer).digest('hex'))
})

test('HMAC Generator masks the key and checks signatures', async ({ page }, info) => {
  await open(page, 'HMAC Generator')
  await button(page, 'Load sample').click()
  await expect(page.getByLabel('Secret key')).toHaveAttribute('type', 'password')
  const digest = 'f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8'
  await expect(output(page)).toHaveText(digest)
  await page.getByLabel('Expected signature').fill(digest)
  await expect(page.locator('.feedback')).toContainText('Verified match')
  await capture(page, info, 'hmac')
  await page.getByLabel('Secret key').fill('unused-private-key')
  await expect(page.locator('.feedback')).toContainText('Mismatch')
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('unused-private-key')
})

test('Mock Data Generator preserves seeded records across exports', async ({ page }, info) => {
  await open(page, 'Mock Data Generator')
  await page.getByLabel('Quantity').fill('12')
  await page.getByLabel('Seed').fill('42')
  await page.getByLabel('Locale').selectOption('de')
  await page.getByLabel('Address').uncheck()
  await button(page, 'Generate').click()
  await expect(page.locator('tbody tr')).toHaveCount(12)
  await capture(page, info, 'mock')
  const records = JSON.parse((await download(page)).toString())
  expect(records[0]).not.toHaveProperty('Address')
  for (const type of ['CSV', 'Text']) {
    await page.getByLabel('Export as').selectOption(type)
    expect((await download(page)).toString()).toContain(records[0].Name)
  }
})

test('QR Code Generator previews, copies and exports images offline', async ({ page }, info) => {
  await open(page, 'QR Code Generator')
  await paste(page, 'Offline Developer Toolbox 🌎')
  const preview = page.getByAltText('QR preview')
  await expect(preview).toBeVisible()
  await expect.poll(() => preview.evaluate(node => (node as HTMLImageElement).naturalWidth)).toBe(512)
  await capture(page, info, 'qr')
  const image = await download(page)
  expect(image.readUInt32BE(16)).toBe(512)
  await button(page, 'Copy').click()
  await expect(page.getByText('Image copied')).toBeVisible()
  await page.getByLabel('Export as').selectOption('SVG')
  expect((await download(page)).toString()).toContain('<svg')
  await operation(page, 'Wi-Fi')
  await page.getByLabel('Network name').fill('Example')
  await page.getByLabel('Wi-Fi password').fill('private-test')
  await expect(preview).toBeVisible()
  await operation(page, 'Contact')
  await page.getByLabel('Full name').fill('Alex Smith')
  await expect(preview).toBeVisible()
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('private-test')
})

test('Password Strength Checker updates locally without storing the password', async ({ page }, info) => {
  await open(page, 'Password Strength Checker')
  const password = page.getByLabel('Password', { exact: true })
  await expect(password).toHaveAttribute('type', 'password')
  await password.fill('password123')
  await expect(page.locator('.analysis')).toContainText('dictionary')
  await capture(page, info, 'strength')
  await password.fill('東京☆swift-birch-28^aT')
  await expect(page.locator('.feedback')).toContainText('Strong')
  await page.getByLabel('Switch theme', { exact: false }).click()
  await capture(page, info, 'strength-light')
  await page.setViewportSize({ width: 520, height: 460 })
  await capture(page, info, 'strength-small')
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('swift-birch')
  await password.fill('')
  await expect(page.locator('.analysis')).toHaveCount(0)
})

const formats = [
  ['script', 'JS & TS Formatter', 'Formatted', 'function active', 'js'],
  ['styles', 'HTML & CSS Formatter', 'Formatted', '<section', 'html'],
  ['sql', 'SQL Formatter', 'Formatted', 'SELECT', 'sql'],
  ['xml', 'XML Formatter', 'Valid XML', '<catalog', 'xml'],
  ['yaml', 'JSON ↔ YAML', 'Converted', 'project:', 'yaml'],
  ['csv', 'JSON ↔ CSV', '3 rows', 'Zoë', 'csv'],
  ['xmlData', 'JSON ↔ XML', 'Converted', '<catalog', 'xml'],
  ['entities', 'HTML Entities', 'Converted', '&lt;', 'txt'],
]
for (const [id, title, status, expected, extension] of formats) {
  test(title + ' offline sample, controls, clipboard and files', async ({ page }, info) => {
    await open(page, title)
    await button(page, 'Load sample').click()
    const feedback = page.locator('.feedback')
    await expect(feedback).toContainText(status)
    await expect(output(page)).toContainText(expected)
    await capture(page, info, id)
    const file = await download(page)
    expect(file.toString()).toContain(expected)
    await checkCopy(page, expected)
    if (id === 'csv' || id === 'yaml') await expect(page.getByText('Output copied')).toHaveCount(0)
    if (id === 'script') {
      await page.getByLabel('Language', { exact: true }).selectOption('TSX')
      await page.getByLabel('Single quotes').check()
      await page.getByLabel('Semicolons').uncheck()
      await upload(page, 'const title:string="こんにちは";const app=<span>{title}</span>', 'demo.tsx')
      await expect(output(page)).toContainText("'こんにちは'")
      await paste(page, 'const =')
      await expect(page.getByRole('alert')).toContainText('syntax')
    } else if (id === 'styles') {
      await page.getByLabel('Language', { exact: true }).selectOption('SCSS')
      await operation(page, 'Minify')
      await paste(page, '$c: red;\n.a { color: $c; }')
      await expect(output(page)).toContainText('color:$c')
    } else if (id === 'sql') {
      await page.getByLabel('Dialect').selectOption('SQL Server')
      await page.getByLabel('Keywords').selectOption('Lower')
      await expect(output(page)).toContainText('select')
      await upload(page, 'select (', 'demo.sql')
      await expect(page.getByRole('alert')).toContainText('SQL')
    } else if (id === 'xml') {
      await operation(page, 'Validate')
      await paste(page, '<x></y>')
      await expect(page.getByRole('alert')).toContainText('line')
      await upload(page, '<root><a>  ok  </a></root>', 'demo.xml')
      await expect(feedback).toContainText('Valid XML')
    } else if (id === 'entities') {
      await operation(page, 'Decode')
      await paste(page, '&lt;img src=x onerror=alert(1)&gt; &#x1F30D;')
      await expect(output(page)).toContainText('<img src=x onerror=alert(1)> 🌍')
      await expect(output(page).locator('img')).toHaveCount(0)
    } else {
      if (id === 'csv') {
        await page.getByLabel('Table preview').check()
        await expect(page.locator('tbody tr')).toHaveCount(3)
        await capture(page, info, 'csv-table')
        await page.getByLabel('Table preview').uncheck()
      }
      await button(page, 'Reverse conversion').click()
      await expect(output(page)).toContainText(id === 'csv' ? 'Zoë' : 'Atlas')
      await upload(page, file.toString(), 'example.' + extension)
      await expect(output(page)).toContainText(id === 'csv' ? 'Zoë' : 'Atlas')
      if (id === 'csv') {
        await paste(page, 'name\n=1+1')
        await expect(feedback).toContainText('Formula injection')
      }
      if (id === 'xmlData') {
        await page.getByLabel('Keep namespaces').uncheck()
        await paste(page, '<!DOCTYPE root><root/>')
        await expect(page.getByRole('alert')).toContainText('disabled')
      }
      if (id === 'yaml') {
        await page.getByLabel('Switch theme', { exact: false }).click()
        await capture(page, info, 'yaml-light')
        await page.setViewportSize({ width: 520, height: 460 })
        await capture(page, info, 'yaml-small')
      }
    }
    await button(page, 'Clear input').click()
    await expect(output(page)).toHaveCount(0)
  })
}

test('Regex Playground shows groups, replacements and recovers after a timeout', async ({ page }, info) => {
  await open(page, 'Regex Playground')
  await button(page, 'Load sample').click()
  await expect(page.locator('.feedback')).toContainText('3 matches')
  await expect(page.locator('.change-capture')).toHaveCount(6)
  await expect(output(page)).toContainText('Group 2')
  await capture(page, info, 'regex')
  await operation(page, 'Replace')
  await expect(output(page)).toContainText('API #208')
  await page.getByLabel('Pattern').fill('(')
  await expect(page.getByRole('alert')).toContainText('Invalid expression')
  await paste(page, 'a'.repeat(40000) + '!')
  await page.getByLabel('Pattern').fill('^(a+)+$')
  await page.keyboard.press('Control+k')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('alert')).toContainText('timed out')
  await page.getByLabel('Pattern').fill('a+')
  await expect(page.locator('.feedback')).toContainText('1 match')
})

test('Text Comparison exports edits and switches views', async ({ page }, info) => {
  await open(page, 'Text Comparison')
  await button(page, 'Load sample').click()
  await expect(page.locator('.modified')).toHaveText('1 modified')
  await expect(page.locator('.change-added')).toHaveCount(1)
  await expect(page.locator('.change-removed')).toHaveCount(1)
  await capture(page, info, 'textDiff')
  expect((await download(page, 'Export comparison')).toString()).toContain('+ Preview Markdown')
  await page.getByLabel('Comparison view').selectOption('Unified')
  await expect(page.getByLabel('Unified editor')).toContainText('- Legacy notes')
  await expect(page.getByText('Output exported')).toHaveCount(0)
  await capture(page, info, 'unified')
  await page.getByLabel('Comparison level').selectOption('Word')
  await page.getByLabel('Ignore case').check()
  await page.getByLabel('Ignore whitespace').check()
  await expect(page.getByLabel('Unified editor')).toContainText('{+')
  await page.getByLabel('Comparison view').selectOption('Side by side')
  await expect(page.getByLabel('Revised editor')).toContainText('Preview Markdown')
})

test('Case Converter copies individual Unicode styles', async ({ page }, info) => {
  await open(page, 'Case Converter')
  await paste(page, 'Café developer toolkit')
  await expect(page.locator('.case-list code')).toHaveCount(10)
  await capture(page, info, 'case')
  await checkCopy(page, 'caféDeveloperToolkit', 'Copy camelCase')
  await button(page, 'Clear input').click()
  await expect(page.locator('.case-list')).toHaveCount(0)
})

test('String Manipulation updates counts and line transformations', async ({ page }, info) => {
  await open(page, 'String Manipulation')
  await button(page, 'Load sample').click()
  await expect(page.locator('.feedback')).toContainText('6 lines')
  await expect(output(page).locator('.cm-line')).toHaveCount(4)
  await operation(page, 'Add prefix and suffix')
  await page.getByLabel('Prefix').fill('City · ')
  await expect(output(page)).toContainText('City · Osaka')
  await capture(page, info, 'strings')
  await operation(page, 'Find and replace')
  await page.getByLabel('Find', { exact: true }).fill('Tokyo')
  await page.getByLabel('Replace with').fill('東京')
  await expect(output(page)).toContainText('東京')
  expect((await download(page)).toString()).toContain('東京')
})

test('JSONPath Tester filters locally and rejects bad input', async ({ page }, info) => {
  await open(page, 'JSONPath Tester')
  await button(page, 'Load sample').click()
  await expect(output(page)).toContainText('Atlas')
  await capture(page, info, 'path')
  await page.getByLabel('Examples').selectOption({ label: 'Under 10' })
  await expect(page.locator('.feedback')).toContainText('1 result')
  await expect(output(page)).toContainText('Orbit')
  await page.getByLabel('JSONPath', { exact: true }).fill('$.books[')
  await expect(page.getByRole('alert')).toContainText('Invalid JSONPath')
  await page.getByLabel('JSONPath', { exact: true }).fill('$..id')
  await upload(page, '{"id":9007199254740993}', 'input.json')
  await expect(output(page)).toContainText('9007199254740993')
})

test('JSON Schema Validator imports a local schema and blocks remote refs', async ({ page }, info) => {
  await open(page, 'JSON Schema Validator')
  await button(page, 'Load sample').click()
  await expect(page.locator('.feedback')).toContainText('Valid document')
  const picker = page.waitForEvent('filechooser')
  await page.getByRole('region', { name: 'Schema', exact: true }).getByText('Import').click()
  await (await picker).setFiles({ name: 'schema.json', mimeType: 'application/json',
    buffer: Buffer.from('{\n  "type": "object",\n  "properties": {\n    "age": {"minimum": 30}\n  },\n  "required": ["id"]\n}') })
  await expect(page.locator('.schema-report')).toContainText('/age')
  await expect(page.locator('.schema-report')).toContainText('/id')
  await capture(page, info, 'schema')
  await page.getByLabel('Schema draft').selectOption('2020-12')
  await expect(page.locator('.feedback')).toContainText('2020-12')
  const schema = page.getByLabel('Schema editor')
  await schema.click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText('{"$ref":"https://example.invalid/schema.json"}')
  await expect(page.getByRole('alert')).toContainText('External references')
})

test('Markdown Editor previews local markup and blocks unsafe content and resources', async ({ page }, info) => {
  await open(page, 'Markdown Editor')
  await button(page, 'Load sample').click()
  const preview = page.locator('article.md-preview')
  await expect(preview.locator('table')).toBeVisible()
  await expect(preview.locator('.hljs-keyword')).toBeVisible()
  await expect(preview).toContainText('☑')
  await capture(page, info, 'markdown')
  expect((await download(page, 'Export Markdown')).toString()).toContain('# Sprint notes')
  const requests: string[] = []
  page.on('request', request => { if (request.url().includes('example.invalid')) requests.push(request.url()) })
  await upload(page, '# 安全\n<script>alert(1)</script>\n![image](https://example.invalid/i.png)\n<img src=x onerror=alert(2)>', 'test.md')
  await expect(preview.locator('h1')).toHaveText('安全')
  await expect(preview.locator('script,img,svg,iframe,[src],[href]')).toHaveCount(0)
  const html = (await download(page, 'Export HTML')).toString()
  expect(html).toContain('<h1>安全</h1>')
  expect(html).not.toMatch(/<script|<img|<iframe/)
  expect(requests).toEqual([])
  await button(page, 'Load sample').click()
  await expect(preview.locator('table')).toBeVisible()
  await page.getByLabel('Switch theme', { exact: false }).click()
  await expect(page.getByText('Output exported')).toHaveCount(0)
  await capture(page, info, 'markdown-light')
  await page.setViewportSize({ width: 520, height: 460 })
  await capture(page, info, 'markdown-compact')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(520)
})

test('Large Unicode file transformations keep full output and leave preferences clean', async ({ page }) => {
  await open(page, 'String Manipulation')
  const text = '私密🌍'.repeat(70000)
  await upload(page, text, 'private.txt')
  await expect(page.locator('.preview')).toHaveCount(2)
  expect((await download(page)).toString()).toBe(text)
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('私密')
})

test('lazy Home, keyboard navigation, reduced motion and worker cancellation', async ({ page }) => {
  const loaded = () => page.evaluate(() => performance.getEntriesByType('resource').map(e => e.name))
  expect((await loaded()).join(' ')).not.toMatch(/Workspace-|worker-/)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const search = page.getByLabel('Search tools')
  await search.fill('regex')
  await search.press('ArrowDown')
  const row = page.locator('nav button').first()
  await expect(row).toBeFocused()
  await expect(row).toHaveCSS('transition-duration', '0s')
  await row.press('ArrowUp')
  await expect(search).toBeFocused()
  await search.press('Enter')
  await expect(page.locator('h1')).toHaveText('Regex Playground')
  await page.getByLabel('Pattern').fill('^(a+)+$')
  const worker = page.waitForEvent('worker')
  await upload(page, 'a'.repeat(40000) + '!')
  const started = await worker
  const closed = new Promise<void>(resolve => started.once('close', () => resolve()))
  await button(page, 'Cancel').click()
  await closed
  await expect(page.locator('.feedback')).toHaveText('Waiting for input')
  await button(page, 'Load sample').click()
  await expect(page.locator('.feedback')).toContainText('3 matches')
  await expect.poll(() => page.workers().length).toBe(0)
})

test('large table preview mounts one page and exports the full dataset', async ({ page }) => {
  await open(page, 'Mock Data Generator')
  await page.getByLabel('Quantity').fill('500')
  await button(page, 'Generate').click()
  await expect(page.locator('tbody tr')).toHaveCount(25)
  await button(page, 'Next').click()
  await expect(page.locator('.paging')).toContainText('26–50 of 100')
  expect(JSON.parse((await download(page)).toString())).toHaveLength(500)
})

test('oversized keyboard paste keeps the draft and shortcuts usable', async ({ page }) => {
  await open(page, 'JSON Formatter')
  await button(page, 'Load sample').click()
  const editor = page.getByLabel('Input editor')
  await expect(editor).toContainText('Atlas')
  await editor.evaluate(el => {
    const clipboardData = new DataTransfer()
    clipboardData.setData('text/plain', 'x'.repeat(2097153))
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }))
  })
  await expect(page.getByRole('alert')).toContainText('Paste exceeds')
  await expect(editor).toContainText('Atlas')
  await page.keyboard.press('Control+k')
  await expect(page.getByLabel('Search commands')).toBeFocused()
})

const instruments = ['Unix Timestamp Converter','Timezone Converter','Cron Expression Tester',
  'Cron Expression Explainer','Color Converter','Color Palette Generator','Color Contrast Checker']

async function example(page: Page, index: number) {
  await open(page, instruments[index])
  await button(page,'Load sample').click()
  await expect(page.locator('[aria-label="Output"] .instrument')).toBeVisible()
}

test('Unix Timestamp Converter preserves fractions and suspends the live clock', async ({ page }, info) => {
  await example(page,0)
  await button(page,'Pause').click()
  await capture(page,info,'unix')
  await checkCopy(page,'1709210096123456789','Copy Nanoseconds')
  await page.getByLabel('Numeric input unit').selectOption('Nanoseconds')
  await paste(page,'-1')
  await expect(page.locator('.readings')).toContainText('1969-12-31T23:59:59.999999999Z')
  await button(page,'Resume').click()
  await button(page,'Use time').click()
  await expect(page.getByLabel('Numeric input unit')).toHaveValue('Seconds')
})

test('Timezone Converter searches cities and handles gaps and repeated times', async ({ page }, info) => {
  await example(page,1)
  await page.getByLabel('Add location').fill('Sydney')
  await button(page,'Australia/Sydney').click()
  await page.getByRole('combobox',{name:'Clock',exact:true}).selectOption('12 hours')
  await expect(page.locator('.readings')).toContainText('+1 day')
  await expect(page.locator('.readings')).toContainText('PM')
  await capture(page,info,'zones')
  await page.getByLabel('Timezone',{exact:true}).fill('New York')
  await button(page,'America/New_York').first().click()
  await page.getByLabel('Local date and time').fill('2024-03-10 02:15')
  await expect(page.locator('.feedback')).toContainText('Nonexistent')
  await page.getByLabel('Local date and time').fill('2024-11-03 01:15')
  await expect(page.locator('.feedback')).toContainText('Ambiguous')
  await page.getByLabel('Repeated hour').selectOption('Later')
  await expect(page.locator('.readings')).toContainText('UTC-05:00')
})

test('Cron Expression Tester validates schedules and edits fields', async ({ page }, info) => {
  await example(page,2)
  await expect(page.locator('.readings > div')).toHaveCount(5)
  await capture(page,info,'cron')
  await page.getByLabel('Minute',{exact:true}).fill('60')
  await expect(page.locator('.feedback.invalid')).toContainText('minute')
  await button(page,'Every 30 seconds').click()
  await expect(page.getByLabel('Second',{exact:true})).toHaveValue('*/30')
  await expect(page.locator('.feedback')).toContainText('Valid schedule')
  await button(page,'Explain fields').click()
  await expect(page.locator('h1')).toHaveText(instruments[3])
  await expect(page.getByLabel('Cron expression',{exact:true})).toHaveValue('*/30 * * * * *')
})

test('Cron Expression Explainer shares a schedule with the tester', async ({ page }, info) => {
  await example(page,3)
  await expect(page.locator('.readings')).toContainText('Monday through Friday')
  await capture(page,info,'explain')
  await paste(page,'0 9 1 * MON')
  await expect(page.locator('.instrument h3')).toContainText(' OR ')
  await button(page,'Test schedule').click()
  await expect(page.locator('.readings')).toContainText('Run 5')
  await checkCopy(page,' OR ')
})

test('Color Converter supports picking, alpha, copy and gamut feedback', async ({ page }, info) => {
  await example(page,4)
  await expect(page.locator('.readings > div')).toHaveCount(8)
  await capture(page,info,'color')
  await page.getByLabel('Color picker').fill('#ff0000')
  await expect(page.locator('.readings')).toContainText('hsl(0 100% 50%)')
  await page.getByLabel('Alpha',{exact:true}).fill('128')
  await expect(page.locator('.readings')).toContainText('#ff000080')
  await checkCopy(page,'#ff000080','Copy HEX')
  await paste(page,'oklch(70% 0.5 20)')
  await expect(page.locator('.feedback.invalid')).toContainText('gamut')
})

test('Color Palette Generator keeps locks and exports each format', async ({ page }, info) => {
  await example(page,5)
  await button(page,'Lock color 2').click()
  await expect(button(page,'Unlock color 2')).toBeVisible()
  const locked = await page.getByTitle('Copy color 2').innerText()
  const before = await page.getByTitle('Copy color 1').innerText()
  await button(page,'Regenerate').click()
  await expect(page.getByTitle('Copy color 2')).toHaveText(locked)
  await expect(page.getByTitle('Copy color 1')).not.toHaveText(before)
  await capture(page,info,'palette')
  expect((await download(page)).toString()).toContain('--brand-2: ' + locked)
  for (const kind of ['JSON','Tailwind']) {
    await page.getByLabel('Export format').selectOption(kind)
    await expect(page.locator('.feedback')).toContainText(kind)
    const result = JSON.parse((await download(page)).toString())
    expect((kind === 'JSON' ? result : result.theme.extend.colors)['brand-2']).toBe(locked)
  }
})

test('Color Contrast Checker composites layers, suggests alternatives and swaps', async ({ page }, info) => {
  await example(page,6)
  await expect(page.locator('.readings')).toContainText('Normal · AAA')
  await capture(page,info,'contrast')
  await page.getByLabel('Foreground',{exact:true}).fill('#00000080')
  await page.getByLabel('Background',{exact:true}).fill('transparent')
  await expect(page.locator('.feedback')).toContainText('4.00:1')
  await expect(page.locator('.readings')).toContainText('Try for 4.5')
  await button(page,'Swap colors').click()
  await expect(page.locator('.feedback')).toContainText('1.00:1')
})

test('instrument workers are deferred and cleaned up, clock stops on blur and navigation', async ({ page }) => {
  await page.evaluate(() => {
    const timers = new Set<number>()
    const add = window.setInterval.bind(window)
    const clear = window.clearInterval.bind(window)
    Object.assign(window, { timers, setInterval: (cb: TimerHandler, ms: number, ...args: unknown[]) => {
      const id = add(cb,ms,...args)
      if (ms === 1000) timers.add(id)
      return id
    }, clearInterval: (id: number) => { timers.delete(id); clear(id) } })
  })
  const count = () => page.evaluate(() => (window as Window & typeof globalThis & {timers:Set<number>}).timers.size)
  expect(page.workers()).toHaveLength(0)
  await example(page,0)
  await expect.poll(count).toBe(1)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect.poll(count).toBe(0)
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect.poll(count).toBe(1)
  for (const title of [...instruments.slice(1), ...instruments]) {
    await page.locator('nav [aria-label="' + title + '"]').click()
    await button(page,'Load sample').click()
  }
  await page.locator('nav [aria-label="Home"]').click()
  await expect.poll(count).toBe(0)
  await expect.poll(() => page.workers().length).toBe(0)
})

test('a stalled cron worker is terminated and the next request recovers', async ({ page }) => {
  await open(page,instruments[2])
  await page.evaluate(() => {
    const Original = window.Worker
    let stalled = false
    window.Worker = class extends Original {
      override postMessage(message: unknown) {
        if (stalled) return super.postMessage(message)
        stalled = true
      }
    }
  })
  await button(page,'Load sample').click()
  await expect(page.locator('.feedback.invalid')).toContainText('timed out')
  await expect.poll(() => page.workers().length).toBe(0)
  await button(page,'Weekdays').click()
  await expect(page.locator('.readings')).toContainText('Run 5')
})

test('palette fits a compact light workspace and bounds rapid changes', async ({ page }, info) => {
  await example(page,5)
  await page.getByRole('button',{name:/Switch theme/}).click()
  await page.setViewportSize({width:680,height:740})
  const slider = page.getByRole('slider')
  await slider.evaluate(el => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!
    for (let i = 2; i <= 16; i++) {
      set.call(el,String(i))
      el.dispatchEvent(new Event('input',{bubbles:true}))
    }
  })
  await expect(page.locator('.swatches > div')).toHaveCount(16)
  await expect.poll(() => page.workers().length).toBe(0)
  expect(await page.locator('.instrument').evaluateAll(nodes => nodes.every(n => n.scrollWidth <= n.clientWidth + 1))).toBe(true)
  await capture(page,info,'palette-compact')
})

// Exercise the native Rust implementation via an isolated child pipe. The
// application ships no HTTP service or browser-side security implementation.
async function localRust(page:Page) {
  const {spawn} = await import('node:child_process')
  await page.exposeFunction('fixture', (job:unknown) => new Promise((resolve,reject) => {
    const exe='src-tauri/target/debug/examples/crypto_fixture'+(process.platform==='win32'?'.exe':'')
    const child=spawn(exe,[],{stdio:['pipe','pipe','ignore']})
    let data=''
    child.stdout.on('data',chunk=>data+=chunk.toString())
    child.on('error',reject)
    child.on('close',code=>{
      if (code!==0) return reject(new Error('Rust fixture failed'))
      try {resolve(JSON.parse(data))} catch {reject(new Error('Invalid fixture reply'))}
    })
    child.stdin.end(JSON.stringify(job))
  }))
  await page.evaluate(() => {
    Object.assign(window,{isTauri:true,__TAURI_INTERNALS__:{
      transformCallback:()=>1,
      invoke:async (name:string,body:{job:unknown})=>{
        if(name==='cancel_crypto')return
        if(name!=='crypto_action')throw new Error('Unexpected command')
        const reply = await (window as unknown as {fixture:(input:unknown)=>Promise<{Ok?:unknown,Err?:string}>}).fixture(body.job)
        if(reply.Err)throw reply.Err
        return reply.Ok
      },
    }})
  })
}

test('Password Hashing verifies and rejects oversized bcrypt inputs',async ({page},info)=>{
  await localRust(page)
  await open(page,'Password Hashing')
  await button(page,'Load sample').click()
  await expect(page.getByLabel('Result',{exact:true})).toHaveValue(/^\$argon2id\$v=19\$m=65536,t=3,p=1\$/,{timeout:15000})
  await capture(page,info,'password-hash')
  await button(page,'Verify this hash').click()
  await button(page,'Verify password').click()
  await expect(page.locator('.feedback')).toHaveText('Verified',{timeout:15000})
  await operation(page,'hash')
  await page.getByLabel('Algorithm').selectOption('bcrypt')
  await page.getByLabel('Password',{exact:true}).fill('🌎'.repeat(19))
  await button(page,'Hash password').click()
  await expect(page.locator('.feedback.invalid')).toContainText('72 UTF-8 bytes')
})

for(const [name,image] of [['AES Encryption','aes'],['ChaCha20 Encryption','chacha']]){
  test(name+' authenticates, decrypts, rejects tampering and forgets input',async ({page},info)=>{
    test.setTimeout(60000)
    await localRust(page)
    const messages:string[]=[]
    page.on('console',m=>messages.push(m.text()))
    await open(page,name)
    await page.getByLabel('Key mode').selectOption('Raw key')
    await button(page,'Generate key').click()
    await expect(page.locator('.feedback')).toHaveText('Key generated')
    if(image==='chacha')await page.getByLabel('Algorithm').selectOption('XC20P')
    const fixture='Synthetic-only 😀 713'
    await page.getByLabel('Message',{exact:true}).fill(fixture)
    await button(page,'Encrypt').click()
    await expect(page.locator('.feedback')).toContainText('Authenticated JWE')
    const token=await page.getByLabel('Result',{exact:true}).inputValue()
    expect(token.split('.')).toHaveLength(5)
    await capture(page,info,image)
    await button(page,'Decrypt this result').click()
    await button(page,'Decrypt').click()
    await expect(page.getByLabel('Result',{exact:true})).toHaveValue(fixture)
    await page.getByLabel('Encrypted data',{exact:true}).fill(token.slice(0,-8)+(token.at(-8)==='A'?'B':'A')+token.slice(-7))
    await button(page,'Decrypt').click()
    await expect(page.locator('.feedback.invalid')).toContainText('Authentication failed')
    await expect(page.getByLabel('Result',{exact:true})).toHaveValue('')
    await page.locator('nav [aria-label="Home"]').click()
    await open(page,name)
    await expect(page.getByLabel('Message',{exact:true})).toHaveValue('')
    await expect(page.getByLabel('Password',{exact:true})).toHaveValue('')
    expect(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))).not.toContain(fixture)
    expect(messages.join('')).not.toContain(fixture)
  })
}
test('Key Derivation masks keys and guards secret export',async ({page},info)=>{
  await localRust(page)
  await open(page,'Key Derivation')
  await button(page,'Load sample').click()
  await expect(page.locator('.feedback')).toHaveText('Key derived',{timeout:15000})
  await expect(page.getByLabel('Result',{exact:true})).toBeHidden()
  await capture(page,info,'derive')
  await button(page,'Export').click()
  await expect(page.getByRole('dialog')).toContainText('unencrypted')
  await button(page,'Cancel').click()
  await button(page,'Reveal derived key').click()
  await expect(page.getByLabel('Result',{exact:true})).toHaveValue(/^[a-f0-9]{64}$/)
  await page.getByLabel('Key bytes').fill('999')
  await button(page,'Derive key').click()
  await expect(page.locator('.feedback.invalid')).toContainText('16 to 64')
})

test('Digital Signature masks the seed, signs, verifies and reports tampering',async ({page},info)=>{
  await localRust(page)
  await open(page,'Digital Signature')
  await button(page,'Generate pair').click()
  await expect(page.getByLabel('Private seed')).toHaveAttribute('type','password')
  await expect(page.locator('.feedback')).toHaveText('Key generated')
  await button(page,'Export private key').click()
  await expect(page.getByRole('dialog')).toContainText('unencrypted')
  await button(page,'Cancel').click()
  await page.getByLabel('Message',{exact:true}).fill('Synthetic test · π')
  await button(page,'Sign').click()
  await expect(page.locator('.feedback')).toHaveText('Detached signature')
  await capture(page,info,'signature')
  await button(page,'Verify this signature').click()
  await button(page,'Verify signature').click()
  await expect(page.locator('.feedback')).toHaveText('Verified')
  await page.getByLabel('Message',{exact:true}).fill('Modified')
  await button(page,'Verify signature').click()
  await expect(page.locator('.feedback.invalid')).toContainText('Verification failed')
})

test('BLAKE3 checksums share text, import, comparison and copy actions',async ({page},info)=>{
  await open(page,'Hash Generator')
  await button(page,'Load sample').click()
  await page.getByLabel('Algorithm').selectOption('BLAKE3')
  const hex='6437b3ac38465133ffb63b75273a8db548c558465d79db03fd359c6cd5bd9d85'
  await expect(output(page)).toHaveText(hex)
  await upload(page,'abc')
  await page.getByLabel('Expected checksum').fill(hex)
  await expect(page.locator('.feedback')).toContainText('Verified match')
  await capture(page,info,'blake3')
  await page.getByRole('combobox',{name:'Output',exact:true}).selectOption('Base64')
  await expect(output(page)).toHaveText(Buffer.from(hex,'hex').toString('base64'))
  await checkCopy(page,Buffer.from(hex,'hex').toString('base64'))
})

test('crypto preview stays native-only outside Tauri',async ({page})=>{
  await open(page,'AES Encryption')
  await expect(button(page,'Encrypt')).toBeDisabled()
  await expect(page.getByText('Desktop required',{exact:true})).toBeVisible()
})

test('Digital Signature imports line-terminated keys and verifies the RFC 8032 pair', async ({page}) => {
  await localRust(page)
  await open(page, 'Digital Signature')
  const keyFile = (label:string, hex:string) => page.getByLabel(label,{exact:true}).setInputFiles({
    name:'fixture.txt', mimeType:'text/plain', buffer:Buffer.from(hex+'\r\n'),
  })
  const seed = '9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60'
  const publicKey = 'd75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a'
  await keyFile('Import key', seed)
  await expect(page.getByLabel('Private seed')).toHaveValue(seed)
  await paste(page, 'Synthetic message')
  await expect(page.getByLabel('Message',{exact:true})).toHaveValue('Synthetic message')
  await button(page, 'Sign').click()
  await expect(page.getByLabel('Public key',{exact:true})).toHaveValue(publicKey)
  await button(page, 'Verify this signature').click()
  await page.getByLabel('Public key',{exact:true}).fill('')
  await keyFile('Import public', publicKey)
  await expect(page.getByLabel('Public key',{exact:true})).toHaveValue(publicKey)
  await button(page,'Verify signature').click()
  await expect(page.locator('.feedback')).toHaveText('Verified')
  await operation(page,'sign')
  await keyFile('Import key',seed.slice(0,32)+'\n'+seed.slice(32))
  await expect(page.locator('.feedback.invalid')).toContainText('single-line')
  await expect(page.getByLabel('Private seed')).toHaveValue('')
})
