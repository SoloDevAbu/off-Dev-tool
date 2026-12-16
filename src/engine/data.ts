import { encode, decode } from 'he'
import { csvConvert, yamlConvert } from './records'
import { formatXml, xmlConvert } from './xml'
import type { Job, Result } from './tools'

export function convert({ id, input, options: o }: Job): Result {
  if (!input) throw new Error('Enter input first.')
  if (input.length > 2097152) throw new Error('Input exceeds the workspace limit.')
  switch (id) {
    case 'xml': return formatXml(input, o)
    case 'xmlData': return xmlConvert(input, o)
    case 'yaml': return yamlConvert(input, o)
    case 'csv': return csvConvert(input, o)
    case 'entities': {
      const output = o.mode === 'Decode' ? decode(input) : encode(input, {
        useNamedReferences: o.entity === 'Named', decimal: o.entity === 'Decimal',
      })
      return { output, status: 'Converted · Plain text only', extension: 'txt' }
    }
    default: throw new Error('Unknown converter.')
  }
}
