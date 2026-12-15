import { decodeTime, isValid, monotonicFactory, ulid } from 'ulid'
import type { Options, Result } from './tools'

export function integer(value: string, name: string, max: number, min = 1) {
  if (!/^\d+$/.test(value) || +value < min || +value > max) throw new Error(name + ' must be an integer from ' + min + ' to ' + max + '.')
  return +value
}

const lower = 'abcdefghijklmnopqrstuvwxyz'
const upper = lower.toUpperCase()
const numbers = '0123456789'
const symbols = "!@#$%^&*()-_=+[]{};:,.?/~|<>"
const sets: Record<string, string> = {
  Alphabetic: lower + upper, Numeric: numbers, Alphanumeric: lower + upper + numbers,
  Hexadecimal: numbers + 'abcdef',
}

export function generate(id: string, input: string, o: Options): Result {
  if (id === 'ulid' && o.mode === 'Validate') {
    const value = input.trim().toUpperCase()
    if (!isValid(value) || !/^[0-7]/.test(value)) throw new Error('Invalid ULID. Check the alphabet, length and timestamp.')
    return { output: 'Valid ULID\nUTC timestamp\n' + new Date(decodeTime(value)).toISOString(), status: 'Valid ULID' }
  }
  const count = integer(o.quantity, 'Quantity', 10000)
  if (id === 'ulid') {
    const next = o.monotonic ? monotonicFactory() : ulid
    const ids = Array.from({ length: count }, () => next())
    return { ids, output: ids.join('\n'), status: count + ' generated' }
  }
  const password = id === 'password'
  const selected = [o.lowercase && lower, o.uppercase && upper, o.digits && numbers, o.symbols && symbols]
  const groups = password && o.alphabet !== 'Custom'
    ? selected.filter(Boolean).map(s => String(s))
    : [o.alphabet === 'Custom' ? o.custom : sets[o.alphabet]]
  const pools = groups.map(group => [...new Set(Array.from(group))].filter(c => !password || !o.exclude || !'0O1Il|'.includes(c)))
  const chars = pools.flat()
  if (chars.length < 2 || chars.length > 1024 || /[\r\n]/.test(chars.join(''))) throw new Error('Choose 2–1,024 distinct characters without line breaks.')
  const length = integer(o.length, 'Length', 4096, pools.length)
  if (count * length > 1000000) throw new Error('Generate at most 1,000,000 characters per batch.')
  // Reject the incomplete tail of the 16-bit range before reducing modulo the alphabet size.
  const limit = 65536 - 65536 % chars.length
  const buffer = new Uint16Array(2048)
  let offset = buffer.length
  function pick() {
    for (;;) {
      if (offset === buffer.length) { crypto.getRandomValues(buffer); offset = 0 }
      const n = buffer[offset++]
      if (n < limit) return chars[n % chars.length]
    }
  }
  const membership = new Map(pools.flatMap((pool, i) => pool.map(c => [c, 1 << i] as const)))
  function next() {
    // Rejection over entire strings preserves uniformity among policy-compliant results.
    for (;;) {
      let value = '', mask = 0
      for (let i = 0; i < length; i++) {
        const c = pick()
        value += c
        mask |= membership.get(c)!
      }
      if (mask === (1 << pools.length) - 1) return value
    }
  }
  const ids = Array.from({ length: count }, next)
  // Inclusion-exclusion gives the fraction containing every selected group.
  let fraction = 0
  for (let mask = 0; mask < 1 << pools.length; mask++) {
    const missing = pools.filter((_, i) => mask & (1 << i))
    fraction += (-1) ** missing.length * (1 - missing.flat().length / chars.length) ** length
  }
  const bits = Math.floor(length * Math.log2(chars.length) + Math.log2(fraction))
  const level = bits < 40 ? 'Weak' : bits < 64 ? 'Fair' : bits < 96 ? 'Good' : 'Strong'
  return { ids, output: ids.join('\n'), status: count + ' generated · ' + level + ' · ~' + bits + ' bits per value' }
}
