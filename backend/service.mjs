import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { createHash, createPublicKey, randomBytes, randomUUID, sign } from 'node:crypto'
import { MockProvider } from './provider.mjs'

export const policy = JSON.parse(readFileSync(new URL('../licensing.json', import.meta.url)))
const digest = (key) => createHash('sha256').update(key).digest('hex')
const terminal = (state) => ['refunded', 'revoked'].includes(state)
const alphabet = /^[a-zA-Z0-9_-]{1,64}$/
const devPublic = '_RckOFqgx1tk-3jNYC-h2ZH96_drE8WO1wLqyDXp9hg'

// All state transitions are synchronous transactions. Never hold a transaction
// across provider I/O. A checkout redirect is never evidence of payment.
export function service({
  path,
  mode,
  provider,
  signer,
  kid,
  offer,
  rules = policy,
  clock = () => Math.floor(Date.now() / 1000),
}) {
  if (
    !['development', 'sandbox', 'production'].includes(mode) ||
    !alphabet.test(kid ?? '') ||
    !offer ||
    !provider?.name ||
    signer?.type !== 'private' ||
    signer.asymmetricKeyType !== 'ed25519' ||
    (mode !== 'development' &&
      (provider instanceof MockProvider || createPublicKey(signer).export({ format: 'jwk' }).x === devPublic))
  ) {
    throw new Error('Invalid licensing configuration')
  }
  if (
    !Number.isInteger(rules.deviceLimit) ||
    rules.deviceLimit < 1 ||
    rules.deviceLimit > 100 ||
    !['lifetime', 'subscription'].includes(rules.plan) ||
    !Array.isArray(rules.tools) ||
    !rules.tools.length ||
    rules.tools.length > 128 ||
    !rules.tools.every((t) => t === '*' || alphabet.test(t)) ||
    (rules.plan === 'subscription' &&
      (!Number.isSafeInteger(rules.termDays) || rules.termDays < 1 || rules.termDays > 3650))
  ) {
    throw new Error('Invalid offer')
  }
  const db = new DatabaseSync(path)
  db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;')
  function transaction(fn) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = fn()
      db.exec('COMMIT')
      return result
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
  transaction(() => {
    const version = db.prepare('PRAGMA user_version').get().user_version
    if (!version) db.exec(readFileSync(new URL('./migrations/001.sql', import.meta.url), 'utf8'))
    else if (version !== 1) throw new Error('Unsupported schema')
  })
  const order = (id) => db.prepare('SELECT * FROM orders WHERE id=?').get(id)
  const lookup = (key) => {
    if (typeof key !== 'string' || !/^OT-[a-f0-9]{64}$/.test(key)) throw new Error('Invalid purchase key')
    const row = db.prepare('SELECT * FROM orders WHERE digest=?').get(digest(key))
    if (!row) throw new Error('Invalid purchase key')
    return row
  }
  function checkout() {
    const key = 'OT-' + randomBytes(32).toString('hex')
    const id = randomUUID()
    db.prepare("INSERT INTO orders VALUES(?,?,?,?,'pending',?,?,?,NULL)").run(
      id,
      digest(key),
      key.slice(-6),
      offer,
      rules.plan,
      rules.deviceLimit,
      JSON.stringify(rules.tools),
    )
    // Retain the one-time recovery value with the purchaser. Never send it
    // to a provider or encode it in a URL.
    return { key, id, url: provider.checkout({ id, offer }) }
  }
  function webhook(raw, headers) {
    if (!Buffer.isBuffer(raw) || raw.length > 65536) throw new Error('Invalid body')
    const now = clock()
    const e = provider.verify(raw, headers, now)
    if (
      !['paid', 'failed', 'refunded', 'revoked'].includes(e.kind) ||
      typeof e.event !== 'string' ||
      !alphabet.test(e.event)
    )
      throw new Error('Invalid event')
    return transaction(() => {
      const row = order(e.order)
      if (!row || row.offer !== e.offer) throw new Error('Unknown order or offer')
      const previous = db
        .prepare('SELECT * FROM events WHERE provider=? AND event_id=?')
        .get(provider.name, e.event)
      if (previous) {
        if (previous.order_id !== row.id || previous.kind !== e.kind) throw new Error('Conflicting replay')
        return false
      }
      db.prepare('INSERT INTO events VALUES(?,?,?,?)').run(provider.name, e.event, row.id, e.kind)
      if (terminal(row.state) || (row.state === 'paid' && !terminal(e.kind))) return false
      const expiry =
        e.kind === 'paid' && row.plan === 'subscription' ? now + rules.termDays * 86400 : row.expires
      db.prepare('UPDATE orders SET state=?, expires=? WHERE id=?').run(e.kind, expiry, row.id)
      if (terminal(e.kind)) db.prepare('UPDATE devices SET active=0 WHERE order_id=?').run(row.id)
      return true
    })
  }
  function issue(key, device, action) {
    if (
      typeof device !== 'string' ||
      !/^[a-f0-9]{32}$/.test(device) ||
      !['activate', 'restore', 'release'].includes(action)
    )
      throw new Error('Invalid device or operation')
    return transaction(() => {
      const row = lookup(key)
      const now = clock()
      const seat = db.prepare('SELECT active FROM devices WHERE order_id=? AND device=?').get(row.id, device)
      let status = 'active'
      if (terminal(row.state)) {
        if (!seat) throw new Error('Purchase revoked')
        status = 'revoked'
      } else if (row.state !== 'paid') throw new Error('Payment not confirmed')
      else if (action === 'release') {
        if (!seat) throw new Error('Unknown device')
        db.prepare('UPDATE devices SET active=0 WHERE order_id=? AND device=?').run(row.id, device)
        status = 'released'
      } else {
        if (row.expires && row.expires <= now) throw new Error('Subscription expired')
        if (seat?.active === 0) throw new Error('Use the new installation ID')
        if (!seat) {
          const used = db
            .prepare('SELECT COUNT(*) AS n FROM devices WHERE order_id=? AND active=1')
            .get(row.id).n
          if (used >= row.seats) throw new Error('Device limit reached')
          db.prepare('INSERT INTO devices VALUES(?,?,1)').run(row.id, device)
        }
      }
      const claims = {
        product: rules.product,
        mode,
        device,
        id: row.id,
        tail: row.suffix,
        plan: row.plan,
        issued: now,
        until: row.expires,
        limit: row.seats,
        tools: JSON.parse(row.tools),
        status,
      }
      const body = 'v1.' + kid + '.' + Buffer.from(JSON.stringify(claims)).toString('base64url')
      return body + '.' + sign(null, Buffer.from(body), signer).toString('base64url')
    })
  }
  function confirm(key) {
    const row = lookup(key)
    return {
      id: row.id,
      state: row.state,
      devices: db
        .prepare('SELECT device FROM devices WHERE order_id=? AND active=1')
        .all(row.id)
        .map((r) => r.device),
    }
  }
  return { checkout, webhook, issue, confirm, close: () => db.close() }
}
