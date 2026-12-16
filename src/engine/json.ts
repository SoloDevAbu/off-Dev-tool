import { createScanner, parseTree, printParseErrorCode, SyntaxKind, type Node, type ParseError } from 'jsonc-parser'
import { diff } from 'jsondiffpatch'

function invalid(text: string, offset: number, message: string): never {
  const lines = text.slice(0, offset).split(/\r\n?|\n/)
  throw new Error(`Line ${lines.length}, column ${lines.at(-1)!.length + 1}: ${message}`)
}

function parse(text: string) {
  if (!text.trim()) throw new Error('Enter a JSON value.')
  const errors: ParseError[] = []
  const root = parseTree(text, errors, { disallowComments: true, allowTrailingComma: false })
  if (!root || errors.length) {
    const error = errors[0]
    const message = printParseErrorCode(error.error).replace(/([a-z])([A-Z])/g, '$1 $2')
    invalid(text, error.offset, message)
  }
  try { JSON.parse(text) } catch { invalid(text, 0, 'Invalid JSON') }
  return root
}

// Whitespace is the only thing we rewrite. JSON.parse would round numbers
// and collapse duplicate keys if its result were used for serialization.
export function scan(text: string, indent: string) {
  let tokens = 0
  const scanner = createScanner(text, true)
  let level = 0
  let previous = SyntaxKind.Unknown
  let result = ''
  for (let kind = scanner.scan(); kind !== SyntaxKind.EOF; kind = scanner.scan()) {
    if (++tokens > 500000) throw new Error('JSON exceeds the 500,000 token limit.')
    const close = kind === SyntaxKind.CloseBraceToken || kind === SyntaxKind.CloseBracketToken
    const afterOpen = previous === SyntaxKind.OpenBraceToken || previous === SyntaxKind.OpenBracketToken
    if (close) level = Math.max(0, level - 1)
    if (indent && ((close && !afterOpen) || (afterOpen && !close) || previous === SyntaxKind.CommaToken)) {
      result += '\n' + indent.repeat(level)
    }
    if (kind === SyntaxKind.Unknown || scanner.getTokenError()) invalid(text, scanner.getTokenOffset(), 'Invalid token')
    result += text.slice(scanner.getTokenOffset(), scanner.getPosition())
    if (indent && kind === SyntaxKind.ColonToken) result += ' '
    if (kind === SyntaxKind.OpenBraceToken || kind === SyntaxKind.OpenBracketToken) level++
    if (level > 256) invalid(text, scanner.getTokenOffset(), 'Maximum depth is 256')
    if (result.length > 8_388_608) throw new Error('Formatted output exceeds 8 MiB. Try minifying.')
    previous = kind
  }
  const root = parse(text)
  checkKeys(root, text)
  return { result, root }
}

export function formatJson(text: string, indent = '  ') {
  return scan(text, indent).result
}

function checkKeys(node: Node, text: string) {
  const keys = new Set<string>()
  for (const child of node.children ?? []) {
    if (child.type === 'property') {
      const [key, value] = child.children!
      if (keys.has(key.value)) invalid(text, key.offset, 'Duplicate object key')
      keys.add(key.value)
      checkKeys(value, text)
    } else checkKeys(child, text)
  }
}

export interface Mark { from: number; to: number; kind: 'added' | 'removed' | 'modified' | 'match' | 'capture' }

// Compare decimal significands and powers of ten without IEEE-754 coercion.
export function decimal(raw: string) {
  const [base, exponent = '0'] = raw.split(/e/i)
  const [integer, fraction = ''] = base.replace('-', '').split('.')
  const digits = (integer + fraction).replace(/^0+/, '')
  if (!digits) return '0'
  const significant = digits.replace(/0+$/, '')
  if (exponent.length > 1024) throw new Error('Number exponent is too long to compare.')
  const power = BigInt(exponent) + BigInt(digits.length - significant.length - fraction.length)
  return (raw.startsWith('-') ? '-' : '') + significant + 'e' + power
}

function indexed(text: string, label: string) {
  const nodes = new Map<string, Node>()
  let pathLength = 0
  function visit(node: Node, path: string): unknown {
    pathLength += path.length
    if (pathLength > 8388608) throw new Error('JSON paths are too large to compare.')
    if (nodes.size >= 100000) throw new Error('Comparison is limited to 100,000 values per side.')
    nodes.set(path, node)
    if (node.type === 'number') return 'n' + decimal(text.slice(node.offset, node.offset + node.length))
    if (node.type === 'string') return 's' + node.value
    if (!node.children) return node.value
    // Prefix every user key, including __proto__ and jsondiffpatch's _t.
    // Indexed arrays keep comparison linear even for very large lists.
    const record: Record<string, unknown> = { type: node.type }
    node.children.forEach((child, index) => {
      const [name, value] = child.type === 'property' ? child.children! : [null, child]
      const key = name ? name.value : String(index)
      const pointer = key.replaceAll('~', '~0').replaceAll('/', '~1')
      record[':' + pointer] = visit(value, path + '/' + pointer)
    })
    return record
  }
  try {
    const { root } = scan(text, '')
    return { nodes, value: visit(root, '') }
  } catch (error) { throw new Error(label + ' · ' + (error as Error).message) }
}

export function compareJson(before: string, after: string) {
  const left = indexed(before, 'Original')
  const right = indexed(after, 'Revised')
  const summary = { added: 0, removed: 0, modified: 0 }
  const marks: Mark[][] = [[], []]
  const changes: string[] = []
  function collect(delta: unknown, path: string) {
    if (!delta) return
    if (typeof delta === 'object' && !Array.isArray(delta) && !('type' in delta)) {
      for (const [key, child] of Object.entries(delta)) collect(child, path + '/' + key.slice(1))
      return
    }
    const a = left.nodes.get(path)
    const b = right.nodes.get(path)
    const kind = !a ? 'added' : !b ? 'removed' : 'modified'
    summary[kind]++
    const fields = [`"path":${JSON.stringify(path)}`, `"change":"${kind}"`]
    function add(node: Node, side: number, text: string) {
      const from = node.offset
      const to = from + node.length
      marks[side].push({ from, to, kind })
      fields.push(`"${side ? 'after' : 'before'}":` + text.slice(from, to))
    }
    if (a) add(a, 0, before)
    if (b) add(b, 1, after)
    changes.push('{' + fields.join(',') + '}')
  }
  collect(diff(left.value, right.value), '')
  const output = `{"summary":${JSON.stringify(summary)},"changes":[${changes.join(',\n')}]}`
  return { output, summary, marks }
}
