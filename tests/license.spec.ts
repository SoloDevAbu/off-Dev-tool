import { test, expect, type Page } from '@playwright/test'
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import type { Server } from 'node:http'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const settings = (page: Page) => button(page, 'Settings')
const manage = (page: Page) => page.locator('.license-row')
const modal = (page: Page) => page.getByRole('dialog')
const close = (page: Page) => page.keyboard.press('Escape')
const filename = 'license-development.json'
const backend = '../backend/'
async function desktop(page: Page, dir: string) {
  let now = Math.floor(Date.now() / 1000)
  let exported = ''
  await page.exposeFunction('licensing', (command: string, code?: string) => {
    const exe =
      'src-tauri/target/debug/examples/license_fixture' + (process.platform === 'win32' ? '.exe' : '')
    return JSON.parse(
      execFileSync(exe, [dir], {
        input: JSON.stringify({ now, code, repair: command === 'license_repair' }),
        encoding: 'utf8',
      }),
    )
  })
  await page.exposeFunction('saved', (value: string) => {
    exported = value
  })
  await page.addInitScript(() => {
    const bridge = window as unknown as {
      licensing: (name: string, code?: string) => Promise<{ Err?: string; Ok?: unknown }>
      saved: (text: string) => Promise<void>
    }
    Object.assign(window, {
      isTauri: true,
      __TAURI_INTERNALS__: {
        invoke: async (name: string, payload?: { code: string }) => {
          if (name === 'load_preferences') return {}
          if (name === 'save_preferences' || name === 'diagnostic') return
          if (name === 'export_text') {
            await bridge.saved(new TextDecoder().decode(payload as unknown as Uint8Array))
            return true
          }
          if (name === 'license_portal')
            throw 'License portal unavailable. Use a signed file or try again later.'
          if (!name.startsWith('license_')) throw Error('Unexpected command')
          const response = await bridge.licensing(name, payload?.code)
          if (response.Err) throw response.Err
          return response.Ok
        },
      },
    })
  })
  await page.goto('/')
  await page.locator('footer').waitFor()
  return {
    advance: async (days: number) => {
      now += days * 86400
      await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    },
    exported: () => exported,
  }
}

test('signed offline lifecycle through the Rust verifier', async ({ page, baseURL }, info) => {
  const dir = mkdtempSync(join(tmpdir(), 'toolbox-profile-'))
  const { development } = await import(backend + 'development.mjs')
  const { store, simulate } = development(':memory:')
  const requests: string[] = []
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === baseURL) return route.continue()
    requests.push(route.request().url())
    return route.abort()
  })
  const shot = async (name: string) => {
    await page.screenshot({ path: info.outputPath(name + '.png') })
  }
  try {
    await desktop(page, dir)
    await expect(page.locator('footer')).toContainText('14 days left')
    await settings(page).click()
    await shot('license-settings')
    await manage(page).click()
    await button(page, 'Purchase license').waitFor()
    await shot('license-trial')
    await button(page, 'Purchase license').click()
    await shot('license-checkout')
    await button(page, 'Open hosted checkout').click()
    await expect(modal(page).getByRole('alert')).toContainText('unavailable')
    await button(page, 'License details').click()
    await button(page, 'Activate license').click()
    await shot('license-activation')
    const device = await modal(page).locator('code').innerText()
    const order = store.checkout()
    simulate(order.id, 'paid')
    const grant = store.issue(order.key, device, 'activate')
    const modified = grant.slice(0, -8) + (grant.at(-8) === 'a' ? 'b' : 'a') + grant.slice(-7)
    await page.getByLabel('Signed response').fill(modified)
    await button(page, 'Apply code').click()
    await expect(modal(page).getByRole('alert')).toContainText('Signature')
    await expect(page.getByLabel('Signed response')).toHaveValue('')
    await shot('license-invalid')
    const file = page.getByLabel('Signed license file')
    await file.setInputFiles({ name: 'bad.license', mimeType: 'text/plain', buffer: Buffer.alloc(8193) })
    await expect(modal(page).getByRole('alert')).toContainText('8 KiB')
    await file.setInputFiles({ name: 'grant.license', mimeType: 'text/plain', buffer: Buffer.from(grant) })
    await expect(modal(page)).toContainText('License verified')
    await expect(modal(page)).toContainText('•••• •••• ' + order.key.slice(-6))
    expect(readFileSync(join(dir, filename), 'utf8')).not.toContain(order.key)
    await shot('license-lifetime')
    await page.reload()
    await expect(page.locator('footer')).toContainText('Lifetime license')
    await page.getByLabel('Switch theme', { exact: false }).click()
    await settings(page).click()
    await manage(page).click()
    await button(page, 'Restore license').click()
    await shot('license-restore')
    await page.getByLabel('Signed response').fill(store.issue(order.key, device, 'restore'))
    await button(page, 'Apply code').click()
    await expect(modal(page)).toContainText('License verified')
    await button(page, 'Deactivate device').click()
    await shot('license-transfer')
    await page.getByLabel('Signed response').fill(store.issue(order.key, device, 'release'))
    await button(page, 'Apply code').click()
    await expect(modal(page)).toContainText('Device deactivated')
    await button(page, 'Activate license').click()
    await expect(modal(page).locator('code')).not.toHaveText(device)
    await page.setViewportSize({ width: 520, height: 460 })
    await shot('license-compact')
    expect(await modal(page).evaluate((m) => m.scrollWidth <= m.clientWidth + 1)).toBe(true)
    await expect(button(page, 'Apply code')).toBeEnabled()
    expect(requests).toEqual([])
  } finally {
    store.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('expiry, clock rollback, recovery export and damaged activation', async ({ page }, info) => {
  const dir = mkdtempSync(join(tmpdir(), 'toolbox-recovery-'))
  try {
    const state = await desktop(page, dir)
    await page.locator('nav').getByRole('button', { name: 'Text Workspace' }).click()
    const input = page.getByLabel('Input editor')
    await input.click()
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.insertText('Keep this draft 🌍')
    await button(page, 'Send to output').click()
    await state.advance(13)
    await expect(page.locator('footer')).toContainText('1 day left')
    await state.advance(-2)
    await expect(page.locator('.recovery')).toContainText('Check system clock')
    await state.advance(3)
    await expect(page.locator('.recovery')).toContainText('Trial expired')
    await page.screenshot({ path: info.outputPath('license-expired.png') })
    await button(page, 'Export Text Workspace · output').click()
    await expect.poll(state.exported).toBe('Keep this draft 🌍')
    await button(page, 'JSON Formatter').click()
    await expect(page.locator('.panels')).toHaveCount(0)
    await page.keyboard.press('Control+Enter')
    await expect(page.locator('.recovery')).toBeVisible()
    writeFileSync(join(dir, filename), '{broken')
    await page.reload()
    await settings(page).click()
    await manage(page).click()
    await button(page, 'Recover damaged record').waitFor()
    await page.screenshot({ path: info.outputPath('license-damaged.png') })
    await button(page, 'Recover damaged record').click()
    await expect(modal(page)).toContainText('New installation ID')
    await close(page)
    await expect(page.locator('footer')).toContainText('Trial expired')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('local checkout, purchase confirmation and signed download', async ({ page }, info) => {
  const { development } = await import(backend + 'development.mjs')
  const { localServer } = await import(backend + 'server.mjs')
  const mock = development(':memory:')
  const server: Server = localServer(mock)
  await new Promise<void>((resolve) => server.listen(47831, '127.0.0.1', resolve))
  try {
    await page.goto('http://127.0.0.1:47831/purchase')
    await page.screenshot({ path: info.outputPath('license-portal.png') })
    await button(page, 'Start mock checkout').click()
    const key = await page.locator('code').innerText()
    await button(page, 'Simulate success').click()
    await expect(page.locator('h1')).toHaveText('Payment confirmed')
    await page.getByRole('link', { name: 'Manage devices' }).click()
    await page.getByLabel('Purchase key').fill(key)
    await page.getByLabel('Installation ID').fill('a'.repeat(32))
    await button(page, 'Activate').click()
    const file = page.waitForEvent('download')
    await page.getByText('Download signed file').click()
    const response = readFileSync(await (await file).path(), 'utf8')
    expect(response.startsWith('v1.demo.')).toBe(true)
    expect(response.includes(key)).toBe(false)
  } finally {
    server.close()
    mock.store.close()
  }
})

test('scoped subscription, offline access and a signed refund receipt', async ({ page }, info) => {
  const dir = mkdtempSync(join(tmpdir(), 'toolbox-plan-'))
  const { development } = await import(backend + 'development.mjs')
  const { policy } = await import(backend + 'service.mjs')
  const { store, simulate } = development(':memory:', {
    rules: { ...policy, plan: 'subscription', termDays: 30, tools: ['json'] },
  })
  try {
    await desktop(page, dir)
    await settings(page).click()
    await manage(page).click()
    await button(page, 'Activate license').click()
    const device = await modal(page).locator('code').innerText()
    const { key, id } = store.checkout()
    simulate(id, 'paid')
    await page.getByLabel('Signed response').fill(store.issue(key, device, 'activate'))
    await button(page, 'Apply code').click()
    await expect(modal(page)).toContainText('Subscription active')
    await page.screenshot({ path: info.outputPath('license-subscription.png') })
    await close(page)
    await button(page, 'Hash Generator').click()
    await expect(page.locator('.recovery')).toContainText('Tool outside your plan')
    await button(page, 'JSON Formatter').click()
    await page.locator('[title="Load example input"]').click()
    await expect(page.locator('.feedback')).toContainText('Valid JSON')
    simulate(id, 'refunded')
    await page.reload()
    await expect(page.locator('footer')).toContainText('Subscription active')
    await settings(page).click()
    await manage(page).click()
    await button(page, 'Restore license').click()
    await page.getByLabel('Signed response').fill(store.issue(key, device, 'restore'))
    await button(page, 'Apply code').click()
    await expect(modal(page)).toContainText('License revoked')
    await expect(page.locator('footer')).toContainText('days left')
  } finally {
    store.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
