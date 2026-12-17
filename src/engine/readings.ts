import type { Result } from './tools'
export type Rows = [string, string][]

export function report(status: string, readings: Rows): Result {
  return { status, readings, output: readings.map(([key, value]) => key + ': ' + value).join('\n') }
}

export const defaultZones = ['America/New_York', 'Europe/London', 'Asia/Tokyo']
export const units = ['Seconds', 'Milliseconds', 'Microseconds', 'Nanoseconds']
export const cronFields = ['Second', 'Minute', 'Hour', 'Day of month', 'Month', 'Day of week']

export function checkZone(zone: string) {
  try {
    if (!zone || zone.length > 80) throw new Error()
    new Intl.DateTimeFormat('en', { timeZone: zone })
  } catch { throw new Error('Unknown timezone. Choose a city or IANA identifier.') }
}
