import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

const extension = process.platform === 'win32' ? '.exe' : ''
const binary = resolve('src-tauri/target/debug/offline-developer-toolbox' + extension)
const result = spawnSync(binary, [], { encoding: 'utf8', timeout: 60000, killSignal: 'SIGKILL' })
process.stdout.write(result.stdout ?? '')
process.stderr.write(result.stderr ?? '')
if (result.error) throw result.error
if (result.status !== 0 || !result.stdout.includes('Native interface check passed')) {
  throw new Error('Native webview did not confirm the button interaction')
}
