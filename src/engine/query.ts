import { exec } from 'jsonpath-rfc9535'
import { findNodeAtLocation, type Node } from 'jsonc-parser'
import { decimal, formatJson, scan } from './json'
import type { Job, Result } from './tools'

// Ajv and JSONPath filters compare JS numbers. Refuse lossy numeric comparisons.
export function checkedJSON(input: string, label: string, checkNumbers = true) {
  if (input.length > 2097152) throw new Error('Input exceeds the workspace limit.')
  try {
    const { root } = scan(input, '')
    function visit(node: Node) {
      if (node.type === 'number') {
        const raw = input.slice(node.offset, node.offset + node.length)
        if (!Number.isFinite(node.value) || decimal(raw) !== decimal(String(node.value)))
          throw new Error('A number exceeds JavaScript precision. Use a string for exact comparisons.')
      }
      node.children?.forEach(visit)
    }
    if (checkNumbers) visit(root)
    return { root, value: JSON.parse(input) }
  } catch (error) { throw new Error(label + ' · ' + (error as Error).message) }
}

export function pathQuery({ input, options: { query } }: Job): Result {
  if (!query.startsWith('$') || query.length > 4096) throw new Error('Start with $ and use up to 4,096 characters.')
  const { root, value } = checkedJSON(input, 'JSON', query.includes('?'))
  const matches: string[] = []
  let size = 0
  try {
    // Use only normalized paths returned by the RFC interpreter. Slice the original
    // JSON tokens to preserve exact decimals and large integer IDs.
    exec(value, query, (_, path) => {
      const node = findNodeAtLocation(root, path)
      if (!node) throw new Error()
      size += node.length
      if (size > 4000000 || matches.length >= 20000) throw new RangeError()
      matches.push(input.slice(node.offset, node.offset + node.length))
    })
  } catch (error) {
    if (error instanceof RangeError) throw new Error('Too many results. Narrow your query.')
    const column = (error as { location?: {start?: {column: number}} }).location?.start?.column
    throw new Error('Invalid JSONPath' + (column ? ' at column ' + column : '') + '. Check selectors and filter syntax.')
  }
  return { output: formatJson('[' + matches.join(',') + ']'), extension: 'json',
    status: matches.length + (matches.length === 1 ? ' result' : ' results') }
}
