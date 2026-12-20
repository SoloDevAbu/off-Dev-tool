// No registry access. Check every lockfile entry, including platform binaries.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parse } from 'yaml'
const packages = parse(readFileSync('pnpm-lock.yaml','utf8')).packages
const components = JSON.parse(readFileSync('SBOM.cdx.json','utf8')).components
const npm = components.filter(item => item.purl.startsWith('pkg:npm/'))
assert.equal(npm.length, Object.keys(packages).length)
assert.equal(new Set(npm.map(item => item.name + '@' + item.version)).size, npm.length)
for (const item of npm) {
  const key = item.name + '@' + item.version
  const expected = 'sha512-' + Buffer.from(item.hashes[0].content, 'hex').toString('base64')
  assert.equal(packages[key].resolution.integrity, expected, key)
}
console.log('Checked npm integrity for', npm.length, 'locked versions')
