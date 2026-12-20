import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { proof } from './frontend.mjs'

test('reuse requires the same source, toolchain inputs and complete asset tree', t => {
  const cwd = process.cwd()
  const root = mkdtempSync(join(tmpdir(), 'frontend-'))
  t.after(() => {
    process.chdir(cwd)
    rmSync(root, { recursive: true })
  })
  process.chdir(root)
  for (const dir of ['src', 'src-tauri', 'dist']) mkdirSync(dir)
  const inputs = ['src/app.ts', 'index.html', 'licensing.json', 'package.json', 'pnpm-lock.yaml',
    'pnpm-workspace.yaml', 'vite.config.ts', 'tsconfig.json', 'src-tauri/tauri.conf.json',
    'dist/index.html', 'dist/worker.js']
  for (const file of inputs) writeFileSync(file, '{}')
  const env = { ...process.env, TOOLBOX_FRONTEND_PROOF: join(root, 'manifest') }
  const verify = () => spawnSync(process.execPath,
    [fileURLToPath(new URL('./frontend.mjs', import.meta.url)), 'verify'], { env }).status
  assert.equal(verify(), 1)
  const original = proof()
  writeFileSync('manifest', original)
  assert.equal(verify(), 0)
  for (const file of inputs) {
    writeFileSync(file, 'changed')
    assert.notEqual(proof(), original, file)
    writeFileSync(file, '{}')
  }
  writeFileSync('dist/extra.js', '')
  assert.equal(verify(), 1)
  rmSync('dist/extra.js')
  env.VITE_TEST_CHANGE = 'synthetic'
  assert.equal(verify(), 1)
  rmSync('dist/index.html')
  assert.throws(proof, /Missing production/)
})
