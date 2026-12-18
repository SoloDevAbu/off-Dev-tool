import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { development } from './development.mjs'
import { policy, service } from './service.mjs'
import { PaymentProvider } from './provider.mjs'
import { localServer } from './server.mjs'

const one = 'a'.repeat(32),
  two = 'b'.repeat(32),
  other = 'c'.repeat(32)
const decode = (code) => JSON.parse(Buffer.from(code.split('.')[2], 'base64url'))
const fixture = (t) => {
  const mock = development(':memory:')
  t.after(() => mock.store.close())
  return mock
}
test('payment confirmation requires a verified event and permits one allocation per device', (t) => {
  const { store, simulate } = fixture(t)
  const { key, id, url } = store.checkout()
  assert.equal(url, '/checkout/' + id)
  assert.throws(() => store.issue(key, one, 'activate'), /confirmed/)
  assert.equal(simulate(id, 'failed'), true)
  assert.equal(store.confirm(key).state, 'failed')
  assert.throws(() => store.issue(key, one, 'activate'), /confirmed/)
  assert.equal(simulate(id, 'paid'), true)
  assert.equal(simulate(id, 'paid'), false)
  assert.equal(simulate(id, 'failed'), false)
  assert.equal(store.confirm(key).state, 'paid')
  const receipt = decode(store.issue(key, one, 'activate'))
  assert.equal(receipt.plan, 'lifetime')
  assert.equal(receipt.until, null)
  assert.equal(receipt.tail, key.slice(-6))
  assert.deepEqual(receipt.tools, ['*'])
  store.issue(key, one, 'restore')
  store.issue(key, two, 'activate')
  assert.throws(() => store.issue(key, other, 'restore'), /limit/)
  assert.equal(decode(store.issue(key, one, 'release')).status, 'released')
  assert.throws(() => store.issue(key, one, 'restore'), /new installation/)
  store.issue(key, other, 'restore')
  assert.deepEqual(store.confirm(key).devices.sort(), [two, other])
  assert.throws(() => store.issue(key, 'private data', 'activate'), /Invalid/)
  assert.throws(() => store.issue('no', one, 'activate'), /Invalid/)
})
test('webhook rejects changed bodies, invalid signatures, stale or conflicting replays', (t) => {
  const {
    store,
    config: { provider, offer },
  } = fixture(t)
  const order = store.checkout()
  const now = Math.floor(Date.now() / 1000)
  const [raw, headers] = provider.simulate({ ...order, offer }, 'paid', now, 'once')
  assert.throws(() => store.webhook(raw, {}))
  assert.throws(() => store.webhook(Buffer.concat([raw, Buffer.from(' ')]), headers))
  assert.throws(() => store.webhook(Buffer.alloc(65537), headers))
  assert.throws(() => store.webhook(...provider.simulate({ ...order, offer }, 'paid', now - 400)))
  assert.throws(() => store.webhook(...provider.simulate({ ...order, offer: 'other' }, 'paid', now)))
  assert.equal(store.confirm(order.key).state, 'pending')
  assert.equal(store.webhook(raw, headers), true)
  assert.equal(store.webhook(raw, headers), false)
  assert.throws(
    () => store.webhook(...provider.simulate({ ...order, offer }, 'refunded', now, 'once')),
    /Conflicting/,
  )
})
for (const kind of ['refunded', 'revoked'])
  test(kind + ' is terminal even with out-of-order events', (t) => {
    const { store, simulate } = fixture(t)
    for (const initial of [true, false]) {
      const { key, id } = store.checkout()
      if (initial) {
        simulate(id, 'paid')
        store.issue(key, one, 'activate')
      }
      simulate(id, kind)
      assert.equal(simulate(id, 'paid'), false)
      assert.equal(store.confirm(key).state, kind)
      assert.deepEqual(store.confirm(key).devices, [])
      if (initial) assert.equal(decode(store.issue(key, one, 'restore')).status, 'revoked')
      assert.throws(() => store.issue(key, two, 'activate'), /revoked/)
    }
  })
test('subscription duration, entitlement subset and single seat', (t) => {
  let now = 1800000000
  const {
    store,
    config: { provider, offer },
  } = development(':memory:', {
    clock: () => now,
    rules: { ...policy, plan: 'subscription', deviceLimit: 1, termDays: 30, tools: ['aes'] },
  })
  t.after(() => store.close())
  const { key, id } = store.checkout()
  store.webhook(...provider.simulate({ id, offer }, 'paid', now))
  const grant = decode(store.issue(key, one, 'activate'))
  assert.equal(grant.until, now + 30 * 86400)
  assert.deepEqual(grant.tools, ['aes'])
  assert.throws(() => store.issue(key, two, 'activate'), /limit/)
  now += 30 * 86400
  assert.throws(() => store.issue(key, one, 'restore'), /expired/)
  store.webhook(...provider.simulate({ id, offer }, 'refunded', now))
  const revoked = decode(store.issue(key, one, 'restore'))
  assert.equal(revoked.status, 'revoked')
  assert.equal(revoked.until, grant.until)
})
test('SQLite migrations survive restart without storing purchase keys', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'license-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const path = join(dir, 'test.sqlite')
  const { store, simulate } = development(path)
  const { key, id } = store.checkout()
  simulate(id, 'paid')
  store.issue(key, one, 'activate')
  store.close()
  assert.ok(!readFileSync(path).includes(key))
  const reopened = development(path)
  assert.deepEqual(reopened.store.confirm(key).devices, [one])
  reopened.store.close()
})
test('mock provider and fixture signing key cannot run in sandbox or production', (t) => {
  const { config } = fixture(t)
  for (const mode of ['sandbox', 'production']) {
    assert.throws(() => service({ ...config, mode }), /configuration/)
    assert.throws(
      () => service({ ...config, mode, provider: Object.assign(new PaymentProvider(), { name: 'other' }) }),
      /configuration/,
    )
  }
})
test('mock server rejects remote origins and unsigned webhook calls', async (t) => {
  const server = localServer(fixture(t))
  await new Promise((resolve) => server.listen(47831, '127.0.0.1', resolve))
  t.after(() => server.close())
  const base = 'http://127.0.0.1:47831'
  assert.equal(
    (
      await fetch(base + '/orders', {
        method: 'POST',
        body: new URLSearchParams(),
        headers: { origin: 'https://invalid.example' },
      })
    ).status,
    403,
  )
  assert.equal((await fetch(base + '/webhook', { method: 'POST', body: '{}' })).status, 400)
  const res = await fetch(base + '/orders', {
    method: 'POST',
    body: new URLSearchParams(),
    headers: { origin: base },
  })
  assert.equal(res.headers.get('cache-control'), 'no-store')
  assert.match(await res.text(), /Save your mock purchase key/)
})
