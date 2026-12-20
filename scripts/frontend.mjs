// Proof is valid only for one sequential validation on one host. No cached dist.
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { existsSync, lstatSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

function fingerprint(paths) {
  const hash = createHash('sha256')
  function visit(path) {
    const stat = lstatSync(path)
    if (stat.isDirectory()) {
      for (const file of readdirSync(path).sort()) visit(join(path, file))
    } else {
      if (!stat.isFile()) throw new Error('Unexpected frontend input type')
      hash.update(JSON.stringify([path, stat.size]))
      hash.update(readFileSync(path))
    }
  }
  for (const path of paths) visit(path)
  return hash.digest('hex')
}

export function inputs() {
  const files = ['src', 'index.html', 'licensing.json', 'package.json', 'pnpm-lock.yaml',
    'pnpm-workspace.yaml', 'vite.config.ts', 'tsconfig.json', 'src-tauri/tauri.conf.json']
  if (existsSync('public')) files.push('public')
  files.push(...readdirSync('.').filter(name => name.startsWith('.env')).sort())
  const env = Object.keys(process.env).filter(key => key.startsWith('VITE_')).sort()
  return createHash('sha256').update(JSON.stringify([
    process.version, process.platform, process.arch, env.map(k => [k, process.env[k]]), fingerprint(files),
  ])).digest('hex')
}

export function proof() {
  if (!existsSync('dist/index.html')) throw new Error('Missing production frontend')
  return inputs() + ':' + fingerprint(['dist'])
}

if (import.meta.main === undefined) throw new Error("Use Node 24.2 or later")
if (import.meta.main) {
  const path = process.env.TOOLBOX_FRONTEND_PROOF
  if (!path) throw new Error('Use the sequential validation script or a normal Tauri build')
  if (process.argv[2] === 'build') {
    const before = inputs()
    const result = spawnSync('pnpm build', { shell: true, stdio: 'inherit' })
    if (result.status !== 0) process.exit(result.status ?? 1)
    if (before !== inputs()) throw new Error('Inputs changed while building')
    writeFileSync(path, proof(), { flag: 'wx', mode: 0o600 })
  } else if (process.argv[2] !== 'verify' || readFileSync(path, 'utf8') !== proof()) {
    throw new Error('Frontend changed since production build. Restart validation.')
  } else {
    console.log('Verified production frontend inputs and assets')
  }
}
