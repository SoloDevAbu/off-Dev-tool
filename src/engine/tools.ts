import { Base64 } from 'js-base64'
import { decodeJwt, decodeProtectedHeader } from 'jose'
import { v1, v4, v7, validate, version } from 'uuid'
import { compareJson, formatJson, type Mark } from './json'

import type { Options } from './options'
export type { Options } from './options'
export interface Job {
  id: string
  input: string
  second: string
  options: Options
  file?: Uint8Array
  source?: File
  blake3?: string
  digests?: string[]
}
export interface Result {
  readings?: [string, string][]
  picker?: string
  endpoint?: string
  swatches?: string[]
  ratio?: number
  description?: string
  runs?: string[]
  cases?: [string, string][]
  unifiedMarks?: Mark[]
  report?: string[]
  extension?: string
  warning?: string
  table?: string[][]
  rows?: string[][]
  exports?: Record<string, string>
  svg?: string
  rating?: number
  details?: string[]
  output: string
  status?: string
  marks?: Mark[][]
  summary?: { added: number; removed: number; modified: number }
  bytes?: Uint8Array
  ids?: string[]
  expires?: number
}

export function base64Bytes(raw: string, safe: boolean) {
  const value = raw.replace(/[\t\n\r ]/g, '')
  const alphabet = safe ? /^[\w-]+={0,2}$/ : /^[A-Za-z0-9+/]+={0,2}$/
  if (!alphabet.test(value) || (value.includes('=') && value.length % 4 !== 0)) throw new Error('Invalid Base64 alphabet or padding.')
  const bytes = Base64.toUint8Array(value)
  if (Base64.fromUint8Array(bytes, safe).replace(/=+$/, '') !== value.replace(/=+$/, '')) {
    throw new Error('Invalid Base64 length or trailing bits.')
  }
  return bytes
}

function base64({ input, options, file }: Job): Result {
  if (options.mode === 'Encode') {
    const bytes = file ?? new TextEncoder().encode(input)
    return { output: Base64.fromUint8Array(bytes, options.urlSafe), status: bytes.length + ' bytes encoded' }
  }
  const bytes = base64Bytes(input, options.urlSafe)
  try {
    const output = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
    if (!output.includes('\0')) return { output, bytes, status: 'UTF-8 · ' + bytes.length + ' bytes' }
  } catch { /* Non-text files can still be exported byte for byte. */ }
  return { bytes, output: '', status: 'Binary data · ' + bytes.length + ' bytes · Export to save' }
}

function urlText(input: string, mode: string) {
  try {
    switch (mode) {
      case 'Encode component': return encodeURIComponent(input)
      case 'Decode component': return decodeURIComponent(input)
      case 'Encode URL': return encodeURI(input)
      case 'Decode URL': return decodeURI(input)
    }
    decodeURIComponent(input)
    const url = new URL(input)
    return JSON.stringify({
      protocol: url.protocol.slice(0, -1), hostname: url.hostname, port: url.port,
      path: url.pathname, parameters: [...url.searchParams].map(([name, value]) => ({ name, value })),
      fragment: url.hash.slice(1),
    }, null, 2)
  } catch {
    throw new Error(mode === 'Parse URL' ? 'Enter an absolute URL with valid percent escapes.' : 'Malformed URL encoding. Check percent escapes and UTF-8.')
  }
}

function token(raw: string): Result {
  const compact = raw.trim()
  const parts = compact.split('.')
  if (parts.length !== 3 || !/^[\w-]+\.[\w-]+\.[\w-]*$/.test(compact)) {
    throw new Error('Expected a compact JWT with three Base64URL segments.')
  }
  try {
    const [header, payload] = parts.slice(0, 2).map(segment =>
      formatJson(new TextDecoder('utf-8', { fatal: true }).decode(base64Bytes(segment, true))))
    if (parts[2]) base64Bytes(parts[2], true)
    const { alg, typ, b64 } = decodeProtectedHeader(compact)
    if (typeof alg !== 'string' || !alg.trim() || (typ !== undefined && typeof typ !== 'string') ||
      (alg === 'none') !== !parts[2] || b64 === false) throw new Error()
    const claims = decodeJwt(compact)
    const dates: Record<string, string> = {}
    for (const [key, title] of [['iat', 'Issued at'], ['nbf', 'Not before'], ['exp', 'Expires']]) {
      const seconds = claims[key]
      if (seconds === undefined) continue
      if (typeof seconds !== 'number') throw new Error()
      dates[title] = new Date(seconds * 1000).toISOString()
    }
    const output = formatJson(`{"header":${header},"payload":${payload},"timestamps":${JSON.stringify(dates)}}`)
    return { output, status: `Algorithm: ${alg} · Type: ${typ ?? 'unspecified'}`, expires: claims.exp }
  } catch {
    throw new Error('Invalid JWT structure. Check the header, payload, signature encoding and timestamps.')
  }
}

function uuids(input: string, options: Options): Result {
  if (options.mode === 'Validate') {
    const value = input.trim().replace(/^([\da-f]{8})([\da-f]{4})([\da-f]{4})([\da-f]{4})([\da-f]{12})$/i, '$1-$2-$3-$4-$5')
    if (!validate(value)) throw new Error('Invalid UUID. Check the length, version and variant.')
    return { output: 'Valid UUID · version ' + version(value) }
  }
  const count = Number(options.quantity)
  if (!/^\d+$/.test(options.quantity) || count < 1 || count > 10000) throw new Error('Quantity must be an integer from 1 to 10,000.')
  const generate: () => string = { v1, v4, v7 }[options.version]
  const ids = Array.from({ length: count }, () => {
    let value = generate()
    if (options.upper) value = value.toUpperCase()
    return options.compact ? value.replaceAll('-', '') : value
  })
  return { ids, output: options.asJson ? JSON.stringify(ids, null, 2) : ids.join('\n'), status: count + ' generated' }
}

export function processTool(job: Job): Result {
  const { id, input, options } = job
  if (input.length > 2097152 || job.second.length > 2097152) throw new Error('Input exceeds the 2 MiB workspace limit.')
  if (id === 'uuid' && options.mode === 'Generate') return uuids(input, options)
  if (!input && !job.file) throw new Error('Enter input first.')
  switch (id) {
    case 'json': return { output: formatJson(input, options.mode === 'Minify' ? '' : options.indent), status: 'Valid JSON' }
    case 'compare': return compareJson(input, job.second)
    case 'base64': return base64(job)
    case 'url': return { output: urlText(input, options.mode) }
    case 'jwt': return token(input)
    case 'uuid': return uuids(input, options)
    default: throw new Error('Unknown tool.')
  }
}
