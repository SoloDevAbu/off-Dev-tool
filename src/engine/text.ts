import { diffArrays } from 'diff'
import { camelCase, capitalCase, constantCase, dotCase, kebabCase, pascalCase, sentenceCase, snakeCase } from 'change-case'
import type { Job, Options, Result } from './tools'
import type { Mark } from './json'

function regex(input: string, o: Options): Result {
  if (!o.pattern) throw new Error('Enter a pattern without surrounding slashes.')
  let re: RegExp
  try {
    re = new RegExp(o.pattern, o.flags.includes('d') ? o.flags : o.flags + 'd')
  } catch { throw new Error('Invalid expression or flags. Check escapes, groups and duplicate flags.') }
  const marks: Mark[] = []
  const report: string[] = []
  let count = 0, chars = 0, captureSize = 0
  const matches = re.global ? input.matchAll(re) : [re.exec(input)]
  for (const match of matches) {
    if (!match) break
    if (++count > 10000) throw new Error('More than 10,000 matches. Narrow the pattern.')
    const lines: string[] = []
    let longest = 0
    match.indices!.forEach((range, i) => {
      if (!range) return
      const [from, to] = range
      longest = Math.max(longest, to - from)
      if (from !== to) marks.push({ from, to, kind: i ? 'capture' : 'match' })
      const text = input.slice(from, Math.min(from + 256, to))
      const line = (i ? '  Group ' + i : 'Match ' + count) + ' [' + from + ', ' + to + ')  ' +
        JSON.stringify(text) + (to - from > 256 ? '…' : '')
      chars += line.length
      if (chars > 2000000) throw new Error('Too many capture details. Narrow the pattern.')
      lines.push(line)
    })
    captureSize += longest
    report.push(lines.join('\n'))
  }
  re.lastIndex = 0
  const replace = o.mode === 'Replace'
  // Bound expansion before native replacement, including lookahead captures and prefix/suffix tokens.
  const references = o.replacement.match(/\$[&0-9<]/g)?.length ?? 0
  const contexts = o.replacement.match(/\$['\x60]/g)?.length ?? 0
  if (replace && count * (o.replacement.length + contexts * input.length) + references * captureSize > 8000000)
    throw new Error('Replacement is too large.')
  const output = replace ? input.replace(re, o.replacement) : report.join('\n\n') || 'No matches'
  return { output, marks: [marks], status: count + (count === 1 ? ' match' : ' matches') +
    (replace ? ' · Replacement preview' : ' · Zero-based offsets, end excluded') }
}

function cases(input: string): Result {
  const styles: [string, string][] = [
    ['UPPERCASE', input.toUpperCase()], ['lowercase', input.toLowerCase()], ['camelCase', camelCase(input)],
    ['PascalCase', pascalCase(input)], ['snake_case', snakeCase(input)], ['kebab-case', kebabCase(input)],
    ['CONSTANT_CASE', constantCase(input)], ['Title Case', capitalCase(input)],
    ['Sentence case', sentenceCase(input)], ['dot.case', dotCase(input)],
  ]
  return { cases: styles, output: styles.map(([name, text]) => name + ': ' + text).join('\n'), status: '10 styles' }
}

function strings(input: string, o: Options): Result {
  const lines = input.split('\n')
  const words = input.match(/\S+/gu)?.length ?? 0
  const count = (n: number, unit: string) => n + ' ' + unit + (n === 1 ? '' : 's')
  const status = [count([...input].length, 'character'), count(words, 'word'), count(lines.length, 'line'),
    count(new TextEncoder().encode(input).length, 'byte')].join(' · ')
  const result = (output: string) => ({ output, status })
  if (lines.length > 250000) throw new Error('Use up to 250,000 lines.')
  switch (o.mode) {
    case 'Remove duplicates': return result([...new Set(lines)].join('\n'))
    case 'Remove empty lines': return result(lines.filter(line => line.trim()).join('\n'))
    case 'Sort A–Z': case 'Sort Z–A': {
      const sorted = lines.sort(new Intl.Collator(undefined, { numeric: true }).compare)
      return result((o.mode === 'Sort A–Z' ? sorted : sorted.reverse()).join('\n'))
    }
    case 'Reverse lines': return result(lines.reverse().join('\n'))
    case 'Trim lines': return result(lines.map(line => line.trim()).join('\n'))
    case 'Shuffle lines':
      for (let i = lines.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[lines[i], lines[j]] = [lines[j], lines[i]]
      }
      return result(lines.join('\n'))
    case 'Find and replace':
      if (!o.find) throw new Error('Enter text to find.')
      let size = input.length
      return result(input.replaceAll(o.find, () => {
        size += o.substitute.length - o.find.length
        if (size > 8000000) throw new Error('Reduce the replacement length or input size.')
        return o.substitute
      }))
    case 'Normalize spaces': return result(lines.map(line => line.trim().replace(/\s+/gu, ' ')).join('\n'))
    case 'Add prefix and suffix':
      if (lines.length * (o.prefix.length + o.suffix.length) > 8000000) throw new Error('Affixes are too long.')
      return result(lines.map(line => o.prefix + line + o.suffix).join('\n'))
    case 'Number lines': return result(lines.map((line, i) => (i + 1) + '. ' + line).join('\n'))
    default: throw new Error('Choose a line operation.')
  }
}

function tokens(text: string, o: Options) {
  const pattern = o.level === 'Line' ? /[^\n]*\n|[^\n]+$/gu :
    o.level === 'Word' ? /[\p{L}\p{M}\p{N}_]+|\s+|[^\s]/gu : /./gsu
  const values: string[] = [], offsets: number[] = []
  for (const match of text.matchAll(pattern)) {
    let key = match[0]
    if (o.ignoreSpace) {
      key = key.replace(/\s+/gu, '')
      if (!key) continue
    }
    if (values.length >= 300000) throw new Error('Too many comparison units. Choose line comparison or reduce input.')
    values.push(o.ignoreCase ? key.toLowerCase() : key)
    offsets.push(match.index!)
  }
  offsets.push(text.length)
  return { values, offsets }
}

function compare(left: string, right: string, o: Options): Result {
  const a = tokens(left, o), b = tokens(right, o)
  const changes = diffArrays(a.values, b.values, { timeout: 1800, maxEditLength: 20000 })
  if (!changes) throw new Error('Comparison too complex. Try shorter inputs or line comparison.')
  const marks: Mark[][] = [[], []], unifiedMarks: Mark[] = []
  const summary = { added: 0, removed: 0, modified: 0 }
  let i = 0, j = 0, output = ''
  changes.forEach((change, index) => {
    const { added, removed, count } = change
    const start = added ? b.offsets[j] : a.offsets[i]
    if (!added) i += count
    if (!removed) j += count
    const end = added ? b.offsets[j] : a.offsets[i]
    const modified = removed && changes[index + 1]?.added || added && changes[index - 1]?.removed
    const kind = modified ? 'modified' : added ? 'added' : 'removed'
    const changed = added || removed
    if (changed) {
      if (!(added && modified)) summary[kind]++
      marks[added ? 1 : 0].push({ from: start, to: end, kind })
    }
    const fragment = (added ? right : left).slice(start, end)
    const from = output.length
    if (o.level === 'Line') {
      const prefix = added ? '+ ' : removed ? '- ' : '  '
      output += fragment.replace(/^(.|\n)/gm, prefix + '$1') + (fragment.endsWith('\n') ? '' : '\n\\ No newline at end\n')
    } else output += changed ? (added ? '{+' + fragment + '+}' : '[-' + fragment + '-]') : fragment
    if (changed) unifiedMarks.push({ from, to: output.length, kind })
  })
  return { output: output || 'Identical', marks, unifiedMarks, summary, extension: 'txt' }
}

export function textTool({ id, input, second, options }: Job): Result {
  if (Math.max(input.length, second.length) > 2097152) throw new Error('Input exceeds the workspace limit.')
  if (id === 'textDiff') return compare(input, second, options)
  if (id === 'regex') return regex(input, options)
  if (!input) throw new Error('Enter text first.')
  return id === 'case' ? cases(input) : strings(input, options)
}
