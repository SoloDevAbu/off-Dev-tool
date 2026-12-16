import Ajv from 'ajv'
import Ajv2019 from 'ajv/dist/2019'
import Ajv2020 from 'ajv/dist/2020'
import addFormats from 'ajv-formats'
import type { Job, Result } from './tools'
import { checkedJSON } from './query'

export function validateSchema({ input, second, options }: Job): Result {
  const data = checkedJSON(input, 'Document').value
  const schema = checkedJSON(second, 'Schema').value
  const uri = schema?.$schema
  const draft = options.draft !== 'Auto' ? options.draft :
    !uri || /draft-07/.test(uri) ? 'Draft 7' : /2020-12/.test(uri) ? '2020-12' :
      /2019-09/.test(uri) ? '2019-09' : ''
  if (!draft) throw new Error('Supported schemas are Draft 7, 2019-09 and 2020-12.')
  function inspect(node: unknown) {
    if (!node || typeof node !== 'object') return
    for (const [key, value] of Object.entries(node)) {
      if (['$ref', '$dynamicRef', '$recursiveRef'].includes(key) && typeof value === 'string' && !value.startsWith('#'))
        throw new Error('External references are disabled. Use local # references.')
      if (key === '$async' && value === true) throw new Error('Only synchronous local schemas are supported.')
      inspect(value)
    }
  }
  inspect(schema)
  const Engine = draft === '2020-12' ? Ajv2020 : draft === '2019-09' ? Ajv2019 : Ajv
  const ajv = new Engine({ allErrors: true, ownProperties: true, logger: false, strictTypes: false, strictTuples: false })
  addFormats(ajv)
  // No loadSchema hook or compileAsync. All references must resolve in memory.
  try {
    if (!ajv.validateSchema(schema)) throw new Error('schema')
    const validate = ajv.compile(schema)
    const valid = validate(data)
    const errors = validate.errors ?? []
    const report = errors.slice(0, 100).map(error => {
      const field = error.params.missingProperty ?? error.params.additionalProperty
      const path = error.instancePath + (field == null ? '' : '/' + String(field).replaceAll('~', '~0').replaceAll('/', '~1'))
      return (path || '/') + ' · ' + error.message
    })
    const status = (valid ? 'Valid document' : errors.length + (errors.length === 1 ? ' validation error' : ' validation errors')) + ' · ' + draft
    if (errors.length > 100) report.push('Showing first 100 errors.')
    return { status, report, output: [status, ...report].join('\n'), extension: 'txt' }
  } catch {
    const issue = ajv.errors?.[0]
    throw new Error(issue ? 'Schema ' + issue.instancePath + ' · ' + issue.message :
      'Invalid schema. Check keywords, formats, local references and draft.')
  }
}
