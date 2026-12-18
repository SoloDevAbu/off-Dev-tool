import { readFileSync } from 'node:fs'
import { createPublicKey } from 'node:crypto'
import assert from 'node:assert/strict'

const mode = process.argv[2]
const demo = JSON.parse(readFileSync('src-tauri/license.dev.json'))
const profile = JSON.parse(process.env.TOOLBOX_LICENSE_PUBLIC ?? JSON.stringify(demo))
assert.ok(
  ['development', 'sandbox', 'production'].includes(mode) && profile.mode === mode,
  'Unexpected license environment',
)
assert.ok(
  Object.keys(profile).sort().join(',') === 'keys,mode,origin',
  'Only public configuration is allowed',
)
if (mode === 'development') assert.deepEqual(profile, demo)
else {
  assert.ok(/^https:\/\/(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(profile.origin), 'Expected an HTTPS portal origin')
  const entries = Object.entries(profile.keys)
  assert.ok(entries.length >= 1 && entries.length <= 16)
  for (const [id, value] of entries) {
    assert.ok(/^[a-zA-Z0-9_-]{1,32}$/.test(id) && typeof value === 'string')
    assert.ok(!Object.values(demo.keys).includes(value), 'Public test key cannot sign commercial licenses')
    const key = Buffer.from(value, 'base64url')
    assert.ok(key.length === 32 && key.toString('base64url') === value)
    createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x: value }, format: 'jwk' })
  }
}
console.log('Public license profile checked for', mode)
