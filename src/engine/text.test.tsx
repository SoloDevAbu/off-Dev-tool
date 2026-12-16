import { test, expect } from 'vitest'
import { initial, type Options } from './options'
import { textTool } from './text'
import { renderMarkdown } from './markdown'
import { sanitize } from './sanitize'
import { pathQuery } from './query'
import { validateSchema } from './schema'

const job = (id: string, input: string, patch: Partial<Options> = {}, second = '') =>
  ({ id, input, second, options: { ...initial, ...patch } })

test('regex matches, flags, positions and capture replacements', () => {
  const input = '😀 A-1 a-2'
  const match = textTool(job('regex', input, { flags: 'gi' }))
  expect(match.status).toContain('2 matches')
  expect(match.marks![0][0]).toEqual({ from: 3, to: 6, kind: 'match' })
  expect(match.output).toContain('Group 2')
  expect(textTool(job('regex', input, { mode: 'Replace', flags: '' })).output).toBe('😀 A #1 a-2')
  expect(textTool(job('regex', '🌍', { pattern: '(?=.)', flags: 'gu' })).status).toContain('1 match')
  expect(textTool(job('regex', '', { pattern: '^$' })).status).toContain('1 match')
})
test('regex rejects invalid syntax, duplicate flags and excessive matches', () => {
  for (const options of [{ pattern: '(' }, { flags: 'gg' }, { pattern: 'a' }])
    expect(() => textTool(job('regex', 'a'.repeat(15000), options))).toThrow()
})

test.each(['Character','Word','Line'])('diff %s offsets, Unicode, empty and ignored edits', level => {
  const diff = (a: string, b: string, ignore = false) =>
    textTool(job('textDiff', a, { level, ignoreSpace: ignore, ignoreCase: ignore }, b))
  expect(diff('🌎 world', '🌎 WORLD').summary!.modified).toBe(1)
  expect(diff('', '東京').summary!.added).toBe(1)
  expect(diff('a', '').summary!.removed).toBe(1)
  expect(diff('HELLO  there', 'hello there', true).summary).toEqual({ added: 0, removed: 0, modified: 0 })
})
test('line diff exports edits and preserves unchanged lines', () => {
  const result = textTool(job('textDiff', 'one\ntwo\n', {}, 'one\nthree\n'))
  expect(result.output).toBe('  one\n- two\n+ three\n')
  expect(result.unifiedMarks).toHaveLength(2)
  expect(textTool(job('textDiff', 'x\n'.repeat(20000), {}, 'x\n'.repeat(20000))).summary!.modified).toBe(0)
})
test('ten case variants and Unicode', () => {
  const cases = Object.fromEntries(textTool(job('case', 'déjà vu')).cases!)
  expect(Object.keys(cases)).toHaveLength(10)
  expect(cases.camelCase).toBe('déjàVu')
  expect(cases.CONSTANT_CASE).toBe('DÉJÀ_VU')
  expect(cases['dot.case']).toBe('déjà.vu')
  expect(() => textTool(job('case', ''))).toThrow()
})

test('string operations are literal and preserve Unicode', () => {
  const run = (mode: string, input: string, patch: Partial<Options> = {}) =>
    textTool(job('strings', input, { mode, ...patch }))
  expect(run('Trim lines', ' a  \n b').output).toBe('a\nb')
  expect(run('Remove duplicates', 'a\nb\na').output).toBe('a\nb')
  expect(run('Remove empty lines', 'a\n \nb').output).toBe('a\nb')
  expect(run('Sort A–Z', 'b\na').output).toBe('a\nb')
  expect(run('Sort Z–A', 'a\nb').output).toBe('b\na')
  expect(run('Normalize spaces', 'a    b').output).toBe('a b')
  expect(run('Reverse lines', 'a\n🌍').output).toBe('🌍\na')
  expect(run('Shuffle lines', 'a\nb\nc').output.split('\n').sort()).toEqual(['a','b','c'])
  expect(run('Find and replace', 'a.b', { find: '.', substitute: '$&' }).output).toBe('a$&b')
  expect(() => run('Find and replace', 'a')).toThrow()
  expect(run('Number lines', '🌍').status).toBe('1 character · 1 word · 1 line · 4 bytes')
  expect(run('Add prefix and suffix', '東京', { prefix: '[', suffix: ']' }).output).toBe('[東京]')
  expect(run('Remove duplicates', '東京\n'.repeat(50000)).output).toBe('東京\n')
})

test('RFC JSONPath supports filters and preserves exact numbers', () => {
  const run = (query: string, input = '{"books":[{"title":"東京","price":8}]}') => pathQuery(job('path', input, { query })).output
  expect(JSON.parse(run('$.books[?@.price < 10].title'))).toEqual(['東京'])
  expect(run('$..id', '{"id":9007199254740993}')).toContain('9007199254740993')
  expect(run('$.unknown')).toBe('[]')
  expect(() => run('$.a[')).toThrow(/Invalid JSONPath/)
  expect(() => run('$', '{')).toThrow()
  expect(() => run('$.books[?(@.price = 0)]')).toThrow()
  expect(run('$.books[?@.constructor]')).toBe('[]')
})

test.each(['Draft 7','2019-09','2020-12'])('local schema validation %s', draft => {
  const schema = JSON.stringify({ type: 'object', properties: { email: { type: 'string', format: 'email' } }, required: ['email'] })
  const run = (input: string) => validateSchema(job('schema', input, { draft }, schema))
  expect(run('{}').output).toContain('/email')
  expect(run('{"email":"bad"}').output).toContain('/email')
  expect(run('{"email":"alex@example.org"}').status).toContain('Valid document')
})
test('schemas reject remote references and invalid drafts while local references resolve', () => {
  const run = (schema: string) => validateSchema(job('schema', '123', {}, schema))
  expect(run('{"definitions":{"n":{"type":"number"}},"$ref":"#/definitions/n"}').report).toEqual([])
  for (const schema of ['{"$ref":"https://example.invalid/test"}', '{"$ref":"file:///tmp/a"}','{','{"type":"invalid"}','{"$schema":"unsupported"}'])
    expect(() => run(schema)).toThrow()
})
test('Markdown tasks, tables, highlighted fences and inert resources', () => {
  const md = ['# 東京','- [x] Ready','- [ ] Next','','|a|b|','|---|---|','|1|2|','','~~~js','const x = 1','~~~',
    '<script>alert(1)</script>', '![alt](https://example.invalid/test)', '[link](https://example.invalid)'].join('\n')
  const output = sanitize(renderMarkdown(md).output)
  expect(output).toContain('☑ Ready')
  expect(output).toContain('☐ Next')
  expect(output).toContain('<table>')
  expect(output).toContain('hljs-keyword')
  expect(output).not.toMatch(/<script|<img|src=|href=/)
  expect(sanitize('<img src=x onerror="alert(1)"><svg><script>x</script></svg>')).toBe('')
  expect(() => renderMarkdown('x'.repeat(250001))).toThrow()
})
