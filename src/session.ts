import type { Options } from './engine/options'
import type { Result } from './engine/tools'

export interface Session {
  input: string
  second: string
  output: string
  revision: number
  request: number
  file?: Uint8Array
  source?: File
  digests?: string[]
  options?: Options
  result?: Result
  error?: string
}
export const emptySession: Session = {
  input: '', second: '', output: '', revision: 0, request: 0,
  file: undefined, source: undefined, digests: undefined, options: undefined, result: undefined, error: undefined,
}

// Keep all user edits and non-repeatable results. Evict only recomputable
// results, oldest first. Reactivating one schedules its normal debounced run.
export function leaveSession(sessions: Record<string, Session>, id: string) {
  if (!sessions[id]) return sessions
  const next = { ...sessions }
  const leaving = next[id]
  delete next[id]
  next[id] = leaving
  let budget = 4 * 1024 * 1024
  for (const key of Object.keys(next).reverse()) {
    const value = next[key]
    const result = value.result
    if (!result || result.ids || result.exports || value.options?.mode === 'Shuffle lines' ||
      (key === 'base64' && value.options?.automatic === false)) continue
    const size = value.output.length + (result.bytes?.length ?? 0) +
      (result.marks?.reduce((sum, side) => sum + side.length * 32, 0) ?? 0)
    if (size > budget) next[key] = { ...value, output: '', result: undefined, request: -1 }
    else budget -= size
  }
  return next
}
