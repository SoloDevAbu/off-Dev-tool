import { SaxesParser } from 'saxes'
import xmlFormat from 'xml-formatter'
import { XMLBuilder, XMLParser } from 'fast-xml-parser'
import { jsonTree, readNode } from './records'
import type { Options, Result } from './tools'

function validate(text: string, converting = false) {
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw new Error('DTD and entity declarations are disabled.')
  const parser = new SaxesParser({ xmlns: true })
  const events: unknown[] = []
  const preserve: boolean[] = []
  let count = 0
  parser.on('error', () => { throw new Error('XML syntax error at line ' + parser.line + ', column ' + parser.column + '.') })
  parser.on('opentag', tag => {
    if (++count > 100000 || preserve.length > 127) throw new Error('XML exceeds 100,000 elements or 128 levels.')
    if (converting && ['__proto__', 'constructor', 'prototype'].includes(tag.local)) throw new Error('Reserved XML key cannot be mapped safely.')
    const space = tag.attributes['xml:space']?.value
    preserve.push(space ? space === 'preserve' : !!preserve.at(-1))
    events.push([tag.name, Object.values(tag.attributes).map(a => [a.name, a.value])])
  })
  parser.on('closetag', () => { events.push('/'); preserve.pop() })
  parser.on('text', value => {
    if (value.trim() || preserve.at(-1) || (preserve.length && !value.includes('\n'))) events.push(['text', value])
  })
  parser.on('comment', value => events.push(['comment', value]))
  parser.on('cdata', value => events.push(['cdata', value]))
  parser.on('processinginstruction', value => events.push(value))
  parser.write(text).close()
  return JSON.stringify(events)
}

export function formatXml(input: string, o: Options): Result {
  const before = validate(input)
  if (o.mode === 'Validate') return { output: input, status: 'Valid XML', extension: 'xml' }
  const min = o.mode === 'Minify'
  let output: string
  try {
    // Keep multiline text and runs of spaces out of the formatter's indentation pass.
    const saved: string[] = []
    let prefix = 'XMLTEXT_'
    while (input.includes(prefix)) prefix += prefix
    output = xmlFormat(input, {
      indentation: min ? '' : o.indent, lineSeparator: min ? '' : '\n',
      collapseContent: true, strictMode: true,
      filter(node) {
        if (node.type === 'Text' && 'content' in node && typeof node.content === 'string' && (node.content.trim() || !node.content.includes('\n'))) {
          saved.push(node.content)
          node.content = prefix + (saved.length - 1) + '_'
        }
        return true
      },
    }).replace(new RegExp(prefix + '(\\d+)_', 'g'), (_, index) => saved[Number(index)])
  } catch { throw new Error('Unable to format this XML safely. Use Validate to inspect it.') }
  if (validate(output) !== before) throw new Error('Formatting would change XML content. Use Validate to keep the original.')
  return { output, status: 'Valid XML · Content checked', extension: 'xml' }
}

function mapNames(value: unknown, o: Options, building: boolean): unknown {
  if (Array.isArray(value)) {
    if (building && (!value.length || value.some(Array.isArray))) throw new Error('Use nonempty arrays of siblings, without nested arrays.')
    return value.map(item => mapNames(item, o, building))
  }
  if (value === null) throw new Error('XML has no unambiguous null value.')
  if (typeof value !== 'object') return String(value)
  const entries = Object.entries(value)
  const result: Record<string, unknown> = Object.create(null)
  for (const [raw, child] of entries) {
    if (raw === '#text') {
      if (typeof child === 'object') throw new Error('Use scalar #text values.')
      if (!building && !String(child).trim() && entries.some(([k]) => !k.startsWith('@_') && k !== '#text')) continue
      result[raw] = String(child)
      continue
    }
    const attr = raw.startsWith('@_')
    const name = attr ? raw.slice(2) : raw
    const namespace = attr && (name === 'xmlns' || name.startsWith('xmlns:'))
    if (attr && (!o.attributes && !namespace || !o.namespaces && namespace)) continue
    if (attr && typeof child === 'object') throw new Error('Attributes require scalar values.')
    const local = o.namespaces ? name : name.split(':').at(-1)!
    const key = (attr ? '@_' : '') + local
    if (!/^[\p{L}_][\p{L}\p{N}_.:\p{M}-]*$/u.test(name) || ['__proto__','prototype','constructor'].includes(local))
      throw new Error('Use safe XML element and attribute names.')
    if (Object.hasOwn(result, key)) throw new Error('Namespace removal would merge distinct keys.')
    result[key] = mapNames(child, o, building)
  }
  return result
}

export function xmlConvert(input: string, o: Options): Result {
  const warning = (!o.attributes ? 'Attributes omitted. ' : '') + (!o.namespaces ? 'Prefixes removed. ' : '') +
    'XML can lose types, comments, sibling order and single-item arrays.'
  if (o.mode === 'XML → JSON') {
    validate(input, true)
    const tree = new XMLParser({ ignoreAttributes: false, ignoreDeclaration: true, ignorePiTags: true,
      parseTagValue: false, parseAttributeValue: false, trimValues: false, htmlEntities: true }).parse(input)
    return { output: JSON.stringify(mapNames(tree, o, false), null, o.indent), status: 'Converted', warning, extension: 'json' }
  }
  const root = jsonTree(input)
  if (root.type !== 'object' || root.children?.length !== 1 || root.children[0].children![1].type === 'array')
    throw new Error('Use one named root object and put arrays inside it.')
  const mapped = mapNames(readNode(input, root), o, true)
  const raw = new XMLBuilder({ ignoreAttributes: false, format: false, suppressBooleanAttributes: false }).build(mapped)
  return { ...formatXml(raw, { ...o, mode: 'Format' }), warning, status: 'Converted' }
}
