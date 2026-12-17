import { DateTime } from 'luxon'
import type { Job } from './tools'
import { checkZone, defaultZones, report, units, type Rows } from './readings'

const million = 1000000n
const bound = 8640000000000000n * million
const iso = /^(\d{4}|[+-]\d{6})-(\d\d)-(\d\d)(?:[T ]([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.(\d{1,9}))?)?(Z|[+-](?:[01]\d|2[0-3]):?[0-5]\d)?)?$/i

function epoch(ns: bigint, places: number) {
  const digits = (ns < 0 ? -ns : ns).toString().padStart(places + 1, '0')
  const split = digits.length - places
  const fraction = digits.slice(split).replace(/0+$/, '')
  return (ns < 0 ? '-' : '') + digits.slice(0, split) + (fraction && '.' + fraction)
}

function timestamp(input: string, unit = 'Auto') {
  let ns: bigint
  let source: string
  const number = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(input)
  if (number) {
    const [, sign, whole, fraction = ''] = number
    const length = whole.replace(/^0+/, '').length
    const index = unit === 'Auto' ? (length <= 10 ? 0 : length <= 13 ? 1 : length <= 16 ? 2 : 3) : units.indexOf(unit)
    const places = 9 - 3 * index
    if (index < 0 || fraction.length > places) throw new Error('Choose a valid unit. Precision is limited to nanoseconds.')
    ns = BigInt(sign + whole + fraction.padEnd(places, '0'))
    source = units[index] + (unit === 'Auto' ? ' · inferred by digit count' : '')
  } else {
    const match = iso.exec(input)
    if (!match) throw new Error('Use a Unix number or ISO date such as 2024-02-29T12:00:00Z.')
    const date = DateTime.fromISO(input.toUpperCase().replace(' ', 'T'), { zone: 'utc' })
    if (!date.isValid) throw new Error('Invalid calendar date or time.')
    ns = BigInt(date.toMillis()) * million + BigInt((match[7] ?? '').padEnd(9, '0').slice(3))
    source = match[8] ? 'ISO 8601' : 'ISO 8601 · assumed UTC'
  }
  if (ns < -bound || ns > bound) throw new Error('Timestamp outside the supported Date range.')
  // Floor toward the earlier millisecond even immediately before the epoch.
  const millis = Number(ns >= 0 ? ns / million : (ns - million + 1n) / million)
  const date = DateTime.fromMillis(millis, { locale: 'en' })
  const extra = (ns - BigInt(millis) * million).toString().padStart(6, '0')
  const exact = new Date(millis).toISOString().replace('Z', extra + 'Z')
  const rows: Rows = [
    ['Local', date.toFormat('yyyy-MM-dd HH:mm:ss.SSS') + extra + date.toFormat(' ZZ')],
    ['UTC', exact.replace('T', ' ').replace('Z', ' UTC')],
    ['ISO 8601', exact],
    ['Relative', date.toRelative() ?? 'Now'],
  ]
  units.forEach((label, i) => rows.push([label, epoch(ns, 9 - i * 3)]))
  return report(source, rows)
}

function locations(input: string, { zone = 'UTC', destinations = defaultZones, twelve, occurrence }: Job['options']) {
  const match = iso.exec(input)
  if (!match || match[8] || (match[7]?.length ?? 0) > 3) throw new Error('Enter a local date and time without an offset, up to milliseconds.')
  checkZone(zone)
  const local = input.replace(' ', 'T').toUpperCase()
  const wall = DateTime.fromISO(local, { zone: 'utc' })
  const date = DateTime.fromISO(local, { zone })
  if (!date.isValid || !wall.isValid) throw new Error('Invalid calendar date or time.')
  if (+date.setZone('utc', { keepLocalTime: true }) !== +wall) throw new Error('Nonexistent local time during a clock change. Choose another time.')
  const choices = date.getPossibleOffsets().sort((a,b) => +a - +b)
  if (choices.length > 1 && !occurrence) throw new Error('Ambiguous local time. Choose Earlier or Later in Repeated hour.')
  const start = choices[occurrence === 'Later' ? choices.length - 1 : 0]
  if (destinations.length > 12) throw new Error('Compare up to 12 destinations.')
  const rows: Rows = [...new Set([zone, ...destinations])].map(name => {
    checkZone(name)
    const target = start.setZone(name).setLocale('en')
    const days = target.setZone('utc', { keepLocalTime: true }).startOf('day').diff(wall.startOf('day'), 'days').days
    const offset = 'UTC' + target.toFormat('ZZ') + (target.isInDST ? ' · DST' : '')
    const shift = days ? ' · ' + (days > 0 ? '+' : '') + days + (Math.abs(days) === 1 ? ' day' : ' days') : ''
    const clock = (twelve ? 'hh' : 'HH') + ':mm:ss' + (target.millisecond ? '.SSS' : '') + (twelve ? ' a' : '')
    return [name, target.toFormat('ccc, dd LLL yyyy · ' + clock) + ' · ' + offset + shift]
  })
  return report(rows.length + ' locations' + (choices.length > 1 ? ' · ' + occurrence + ' occurrence' : ''), rows)
}

export function time({ id, input, options }: Job) {
  if (input.length > 128) throw new Error('Use a shorter date or timestamp.')
  return id === 'unix' ? timestamp(input.trim(), options.units) : locations(input.trim(), options)
}
