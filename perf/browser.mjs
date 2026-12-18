import { chromium } from '@playwright/test'
import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { performance } from 'node:perf_hooks'

const dist = process.env.PERF_DIST || 'dist'
const output = process.env.PERF_OUT || 'test-results/performance'
const duration = Number(process.env.SOAK_SECONDS || 0)
const root = 'http://127.0.0.1:4173'
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH })
const context = await browser.newContext({ offline: true, viewport: {width: 1200, height: 760} })
const external = []
const assets = new Set()
await context.route('**/*', route => {
  const url = new URL(route.request().url())
  if (url.origin !== root) {
    external.push(url.origin)
    return route.abort()
  }
  const path = dist + (url.pathname === '/' ? '/index.html' : url.pathname)
  assets.add(path)
  return route.fulfill({path})
})
mkdirSync(output, {recursive:true})
const save = data => writeFileSync(output + '/browser.json', JSON.stringify(data, null, 2))
const size = paths => [...paths].reduce((sum, path) => sum + statSync(path).size, 0)
const report = { home: [], files: [], history: [], external }
const page = await context.newPage()
const cdp = await context.newCDPSession(page)
page.setDefaultTimeout(15000)
page.on('pageerror', err => { throw err })
const frame = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve(performance.now()))))
async function snapshot() {
  await cdp.send('HeapProfiler.collectGarbage')
  const {usedSize} = await cdp.send('Runtime.getHeapUsage')
  return {heap: usedSize, ...await cdp.send('Memory.getDOMCounters'), workers: page.workers().length}
}
const open = async title => {
  await page.locator('nav [aria-label="' + title + '"]').evaluate(el => el.click())
  await page.waitForFunction(t => document.querySelector('h1').textContent === t &&
    (t === 'Home' || !!document.querySelector('.panels')), title)
}
async function file(mib, hash) {
  const chunk = Buffer.alloc(1048576, 97)
  const digest = createHash('sha256')
  for (let i=0; i<mib; i++) digest.update(chunk)
  await page.locator('input[type=file]').evaluate((el, count) => {
    const data = new DataTransfer()
    const chunk = new Uint8Array(1048576).fill(97)
    data.items.add(new File(Array(count).fill(chunk), 'sample.txt'))
    el.files = data.files
  }, mib)
  await page.evaluate(() => {
    let last = performance.now()
    window.delays = []
    function record(ts) {
      window.delays.push(ts - last)
      last = ts
      window.tick = requestAnimationFrame(record)
    }
    window.tick = requestAnimationFrame(record)
    document.querySelector('input[type=file]').dispatchEvent(new Event('change', {bubbles: true}))
    window.fileStart = last
  })
  if (hash) {
    const expected = hash === 'blake3' ? '193eb5862d079b25c0ca4c0193f944b561eca46689ceefdb6471ed1ba89e6300' : digest.digest('hex')
    await page.getByLabel('Output editor').getByText(expected, {exact:true}).waitFor()
  } else if (mib > 2) await page.locator('.notice').filter({hasText:'2 MiB'}).waitFor()
  else await page.locator('.preview').nth(1).waitFor()
  return page.evaluate(() => {
    cancelAnimationFrame(window.tick)
    return { ms: Math.round(performance.now() - window.fileStart),
      maxFrameGap: Math.round(Math.max(...window.delays, 0)) }
  })
}
try {
  for (let i=0; i<5; i++) {
    await page.goto(root)
    await page.locator('.tile').first().waitFor()
    report.home.push(Math.round(await frame()))
  }
  report.entryBytes = size(assets)
  report.totalBytes = size(readdirSync(dist, {recursive:true}).map(f => dist+'/'+f).filter(f=>statSync(f).isFile()))
  report.idle = await snapshot()
  const titles = await page.locator('.tile strong').allTextContents()
  assert(titles.length >= 41)
  for (const title of ['Unix Timestamp Converter', 'Timezone Converter', 'Cron Expression Tester',
    'Cron Expression Explainer', 'Color Converter', 'Color Palette Generator', 'Color Contrast Checker',
    'Password Hashing', 'AES Encryption', 'ChaCha20 Encryption', 'Key Derivation', 'Digital Signature']) {
    assert(titles.includes(title), 'Missing benchmark sample for ' + title)
  }
  assert.equal(report.idle.workers, 0)
  assert(![...assets].some(path => /(?:LicensePanel|Expired|CryptoWorkspace|TimePanel|CronPanel|ColorPanel|(?:time|cron|color)\.worker)-/.test(path)),
    'Deferred tools eagerly loaded on Home')
  report.scrollFps = await page.evaluate(async () => {
    const el = document.querySelector('.page')
    const start = performance.now()
    for (let i=0; i<60; i++) {
      el.scrollTop = i / 60 * el.scrollHeight
      await new Promise(requestAnimationFrame)
    }
    return Math.round(60000 / (performance.now()-start))
  })
  for (const mib of [1, 10, 50, 100]) {
    await open('String Manipulation')
    const text = await file(mib, false)
    await open('Hash Generator')
    report.files.push({mib, [mib===1?'text':'reject']:text, sha256:await file(mib, true)})
    await page.locator('[aria-label="Clear input"]').click()
  }
  await page.getByLabel('Algorithm').selectOption('BLAKE3')
  report.blake3_10MiB = await file(10, 'blake3')
  await page.locator('[aria-label="Clear input"]').click()
  await page.getByLabel('Algorithm').selectOption('SHA-256')
  report.toolMs = {}
  const started = performance.now()
  let cycles = 0
  do {
    for (const title of titles) {
      await open(title)
      if (cycles === 0 || duration) {
        const sampleStart = performance.now()
        await page.locator('[title="Load example input"]').evaluate(button => button.click())
        await page.waitForFunction(() => !/Processing|Waiting for input/.test(document.querySelector('.feedback')?.textContent ?? 'Processing'))
        assert.equal(await page.locator('.feedback.invalid').count(), 0, title)
        if (!cycles) report.toolMs[title] = Math.round(performance.now() - sampleStart)
      }
    }
    await open('Hash Generator')
    await file(1,true)
    await page.locator('[aria-label="Clear input"]').click()
    await open('Home')
    await page.waitForFunction(() => !document.querySelector('.cm-editor'))
    ++cycles
    if (cycles < 4 || performance.now() - started >= duration*1000 ||
        performance.now() - started - report.history.at(-1).ms > 30000) {
      const record = {cycles, ms: Math.round(performance.now() - started), ...await snapshot()}
      assert.equal(record.workers, 0)
      report.history.push(record)
      console.log(record)
      save(report)
    }
  } while (cycles < 3 || performance.now() - started < duration*1000)
  assert.deepEqual(external, [])
  const {history, toolMs, ...summary} = report
  if (duration >= 1800) {
    const steady = history.filter(entry => entry.ms > 300000)
    assert(steady.length > 10 && history.at(-1).ms >= duration*1000)
    for (const [metric, tolerance] of [['heap', 8*1024*1024], ['nodes', 500], ['jsEventListeners', 50]]) {
      const high = Math.max(...steady.slice(0, 3).map(s => s[metric])) + tolerance
      assert(!steady.slice(-3).every(s => s[metric] > high), 'Sustained growth in ' + metric)
    }
  }
  console.log('::notice title=Browser performance::'+JSON.stringify({...summary, end:history.at(-1)}))
} finally {
  save(report)
  await browser.close()
}
