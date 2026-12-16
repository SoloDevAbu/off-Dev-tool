import { isMap, isScalar, isSeq, parseDocument, stringify } from 'yaml'
import Papa from 'papaparse'
import type { Node } from 'jsonc-parser'
import { formatJson, scan } from './json'
import type { Options, Result } from './tools'

// Retain the token, never the rounded JS value supplied by the parser.
class Decimal {
  constructor(readonly raw: string) {}
}
export function jsonTree(text: string) {
  return scan(text, '').root
}
export function readNode(text: string, node: Node, yaml = false): unknown {
  if (node.type === 'object') return Object.fromEntries(node.children!.map(pair =>
    [pair.children![0].value, readNode(text, pair.children![1], yaml)]))
  if (node.type === 'array') return node.children!.map(child => readNode(text, child, yaml))
  if (node.type === 'number') {
    const raw = text.slice(node.offset, node.offset + node.length)
    return yaml ? new Decimal(raw) : raw
  }
  return node.value
}

function yamlJson(input: string) {
  const doc = parseDocument(input, { intAsBigInt: true, uniqueKeys: true, version: '1.2' })
  const problem = doc.errors[0] ?? doc.warnings[0]
  if (problem) throw new Error('YAML line ' + (problem.linePos?.[0]?.line ?? 1) + ' · ' + problem.code)
  if (doc.contents == null) throw new Error('Enter a YAML document.')
  function encode(node: unknown, depth: number): string {
    if (depth > 128) throw new Error('YAML exceeds 128 levels.')
    if (node === null) return 'null'
    if (node && typeof node === 'object' && ('tag' in node && node.tag || 'anchor' in node && node.anchor))
      throw new Error('Tags and anchors cannot be preserved in JSON.')
    if (isMap(node)) {
      return '{' + node.items.map(({ key, value }) => {
        if (!isScalar(key) || typeof key.value !== 'string' || key.value === '<<' || key.tag || key.anchor)
          throw new Error('Use plain string keys without YAML merges or tags.')
        return JSON.stringify(key.value) + ':' + encode(value, depth + 1)
      }).join(',') + '}'
    }
    if (isSeq(node)) return '[' + node.items.map(item => encode(item, depth + 1)).join(',') + ']'
    if (!isScalar(node)) throw new Error('YAML aliases cannot be preserved in JSON.')
    if (typeof node.value === 'number' || typeof node.value === 'bigint') {
      if (/^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/.test(node.source ?? '')) return node.source!
      if (typeof node.value === 'bigint') return String(node.value)
      throw new Error('Use finite numbers in JSON numeric syntax.')
    }
    return JSON.stringify(node.value)
  }
  return encode(doc.contents, 0)
}

export function yamlConvert(input: string, o: Options): Result {
  if (o.mode === 'YAML → JSON') return {
    output: formatJson(yamlJson(input), o.indent), extension: 'json', status: 'Converted',
    warning: 'JSON omits YAML comments and presentation styles.',
  }
  const root = jsonTree(input)
  const output = stringify(readNode(input, root, true), {
    indent: o.indent.length, lineWidth: 0,
    customTags: tags => [{
      tag: '!decimal', default: true, resolve: (text: string) => new Decimal(text), identify: value => value instanceof Decimal,
      stringify: node => (node.value as Decimal).raw,
    }, ...tags],
  })
  // Verify serialized scalars, including exact decimals and multiline escapes.
  const roundTrip = yamlJson(output)
  const canonical = (text: string, node: Node) => JSON.stringify(readNode(text, node, true),
    (_, value) => value instanceof Decimal ? 'number:' + value.raw :
      typeof value === 'string' ? 'string:' + value : value)
  if (canonical(input, root) !== canonical(roundTrip, jsonTree(roundTrip))) throw new Error('YAML would change a value. Check keys and escape sequences.')
  return { output, extension: 'yaml', status: 'Converted · Round trip checked' }
}

const delimiters: Record<string, string> = { Comma: ',', Semicolon: ';', Tab: '\t', Pipe: '|' }
export function csvConvert(input: string, o: Options): Result {
  const delimiter = delimiters[o.delimiter]
  const encode = o.mode === 'JSON → CSV'
  let rows: string[][], output: string
  if (encode) {
    const root = jsonTree(input)
    if (root.type !== 'array' || !root.children?.length) throw new Error('Use a nonempty JSON array of records or rows.')
    const matrices = root.children[0].type === 'array'
    const names = new Set<string>()
    function record(node: Node) {
      const values = new Map<string, string>()
      function add(n: Node, key: string, depth = 0) {
        if (depth > 64 || key.length > 8192) throw new Error('Nested column path too long.')
        if (n.type === 'object' || n.type === 'array') {
          if (o.nested === 'Reject') throw new Error('Nested value found. Choose JSON cells or Flatten.')
          if (o.nested === 'Flatten' && n.type === 'object' && n.children?.length) {
            for (const pair of n.children) add(pair.children![1], key + '.' + pair.children![0].value, depth + 1)
            return
          }
        }
        if (values.has(key)) throw new Error('Flattened column names collide.')
        values.set(key, n.type === 'string' ? n.value : input.slice(n.offset, n.offset + n.length))
        names.add(key)
      }
      if (node.type !== (matrices ? 'array' : 'object') || !node.children?.length) throw new Error('Use consistent nonempty records or rows.')
      node.children.forEach((item, i) => matrices ? add(item, String(i + 1)) : add(item.children![1], item.children![0].value))
      return values
    }
    const records = root.children.map(record)
    if (names.size * records.length > 500000) throw new Error('CSV exceeds 500,000 cells.')
    const keys = [...names]
    rows = records.map(row => keys.map(key => row.get(key) ?? ''))
    if (o.headers) rows.unshift(keys)
    output = Papa.unparse(rows, { delimiter, newline: '\n', quotes: true })
  } else {
    const parsed = Papa.parse<string[]>(input.replace(/\r?\n$/, ''), { delimiter, skipEmptyLines: false })
    if (parsed.errors.length) throw new Error('CSV quoting error near row ' + ((parsed.errors[0].row ?? 0) + 1))
    rows = parsed.data
    const keys = rows[0]
    if (!keys || rows.length <= Number(o.headers)) throw new Error('Enter at least one data row.')
    if (o.headers && (new Set(keys).size !== keys.length || keys.some(k => !k.trim()))) throw new Error('Use unique, nonempty headers.')
    const bad = rows.findIndex(row => row.length !== keys.length)
    if (bad >= 0) throw new Error('Inconsistent field count at row ' + (bad + 1))
    if (keys.length * rows.length > 500000) throw new Error('CSV exceeds 500,000 cells.')
    const records = o.headers ? rows.slice(1).map(row => Object.fromEntries(keys.map((k, i) => [k, row[i]]))) : rows
    output = JSON.stringify(records, null, o.indent)
  }
  const formula = rows.some(row => row.some(cell => /^(?:[\t\r\n]|\s*[=+@-])/.test(cell)))
  const table = rows.slice(0, 100 + Number(o.headers)).map(row => row.slice(0, 30).map(cell => cell.slice(0, 500)))
  if (!o.headers) table.unshift(table[0].map((_, i) => 'Column ' + (i + 1)))
  return { output, extension: encode ? 'csv' : 'json', table,
    status: (rows.length - Number(o.headers)) + ' rows',
    warning: formula ? 'Formula injection risk · Open as text. Values are unchanged.' :
      encode ? 'CSV loses types and missing fields. Headerless output omits keys.' : 'All CSV fields remain strings.' }
}
