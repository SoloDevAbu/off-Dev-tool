import { faker as en } from '@faker-js/faker/locale/en'
import { faker as de } from '@faker-js/faker/locale/de'
import { faker as fr } from '@faker-js/faker/locale/fr'
import { integer } from './generate'
import type { Options, Result } from './tools'

export function mock(o: Options): Result {
  const count = integer(o.quantity, 'Record count', 5000)
  const faker = { en, de, fr }[o.locale]
  if (!faker || !o.columns.length) throw new Error('Select at least one field and a locale.')
  faker.seed(o.seed === '' ? undefined : integer(o.seed, 'Seed', 4294967295, 0))
  const generators: Record<string, () => string> = {
    Name: () => faker.person.fullName(), Email: () => faker.internet.exampleEmail(),
    Address: () => faker.location.streetAddress(), Phone: () => faker.phone.number(),
    Company: () => faker.company.name(), 'Job title': () => faker.person.jobTitle(),
    Username: () => faker.internet.username(), City: () => faker.location.city(),
    Country: () => faker.location.country(), UUID: () => faker.string.uuid(),
  }
  const rows = Array.from({ length: count }, () => o.columns.map(name => generators[name]()))
  const table = [o.columns, ...rows]
  const csv = (s: string) => '"' + (/^\s*[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'
  const formats: Record<string, string> = {
    JSON: JSON.stringify(rows.map(row => Object.fromEntries(row.map((cell, i) => [o.columns[i], cell]))), null, 2),
    CSV: table.map(row => row.map(csv).join(',')).join('\r\n'),
    Text: table.map(row => row.join('\t')).join('\r\n'),
  }
  return { output: formats[o.fileType], exports: formats, rows: table.slice(0, 101), status: count + ' records · ' + o.fileType + (count > 100 ? ' · First 100 shown' : '') }
}
