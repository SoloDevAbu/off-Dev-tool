import { Cron } from 'croner'
import cronstrue from 'cronstrue'
import { checkZone, cronFields, report, type Rows } from './readings'
import type { Job } from './tools'

const minimum = [0, 0, 0, 1, 1, 0]
const maximum = [59, 59, 23, 31, 12, 7]
const week = 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday Sunday'.split(' ')
const months = 'January February March April May June July August September October November December'.split(' ')

// Share one bounded grammar and normalized expression across both libraries.
function field(value: string, index: number) {
  const names = index === 5 ? week : index === 4 ? months : []
  const fail = (): never => { throw new Error('Invalid ' + cronFields[index].toLowerCase() + '. Use *, lists, ascending ranges or */step.') }
  function number(raw: string) {
    const n = /^\d{1,2}$/.test(raw) ? Number(raw) :
      names.findIndex(s => s.slice(0, 3).toUpperCase() === raw) + minimum[index]
    if (n < minimum[index] || n > maximum[index]) return fail()
    return n
  }
  const parts = value.split(',')
  const details: string[] = []
  const normalized = parts.map(part => {
    const [range, step, ...rest] = part.split('/')
    if (rest.length || (step !== undefined && (!/^[1-9]\d?$/.test(step) || +step > maximum[index] + 1 - minimum[index]))) fail()
    let label = 'Every ' + cronFields[index].toLowerCase()
    let result = '*'
    if (range === '*') {
      if (parts.length > 1) fail()
    } else {
      const pair = range.split('-').map(number)
      if (pair.length > 2 || (step && pair.length < 2) || pair[1] <= pair[0]) fail()
      label = pair.map(n => names[n - minimum[index]] ?? n).join(' through ')
      result = pair.join('-')
    }
    details.push(label + (step ? ' · step ' + step : ''))
    return result + (step ? '/' + step : '')
  })
  return { normalized: normalized.join(','), detail: details.join(', ') }
}

export function cron({ input, options: { zone = 'UTC' } }: Job, after = new Date()) {
  if (input.length > 256) throw new Error('Use up to 256 characters.')
  const values = input.trim().toUpperCase().split(/\s+/)
  if (![5,6].includes(values.length)) throw new Error('Use five cron fields or six with seconds first.')
  checkZone(zone)
  if (values.length === 5) values.unshift('0')
  const fields = values.map(field)
  const parts = fields.map(f => f.normalized)
  const describe = (expression: string[]) => cronstrue.toString(expression.join(' '), { use24HourTimeFormat: true })
  try {
    // Croner joins restricted calendar and weekday fields by OR. Some
    // cronstrue versions say "and" here even with logicalAndDayFields off.
    const both = parts[3] !== '*' && parts[5] !== '*'
    const description = both
      ? describe(parts.map((v,i) => i === 5 ? '*' : v)) + ' OR ' + describe(parts.map((v,i) => i === 3 ? '*' : v))
      : describe(parts)
    const schedule = new Cron(parts.join(' '), { timezone: zone, paused: true, domAndDow: false })
    const dates = schedule.nextRuns(5, after)
    if (!dates.length) throw new Error()
    const format = new Intl.DateTimeFormat('en-GB', { timeZone: zone, dateStyle: 'medium', timeStyle: 'long' })
    const runs = dates.map(d => format.format(d))
    const rows: Rows = fields.map((f,i) => [cronFields[i], values[i] + ' · ' + f.detail])
    const result = report('Valid schedule · ' + zone, rows)
    return { ...result, description, runs, output: [description, zone, result.output, ...runs].join('\n') }
  } catch {
    throw new Error('Invalid or unschedulable expression. Check the ranges and calendar dates.')
  }
}
