// @vitest-environment node
import { formatSql } from './sql'
import { expect, test } from 'vitest'
import { code } from './code'
import { convert } from './data'
import { initial, type Options } from './options'

const job = (id: string, input: string, mode: string, patch: Partial<Options> = {}) =>
  ({ id, input, second: '', options: { ...initial, mode, ...patch } })

test.each(['JavaScript', 'TypeScript', 'JSX', 'TSX'])('Prettier %s', async script => {
  const types = ['TypeScript','TSX'].includes(script)
  const input = 'const message' + (types ? ': string' : '') + '="東京";' +
    (script.endsWith('X') ? 'const element=<div>{message}</div>' : '')
  const result = await code(job('script', input, 'Format', { script, single: true, semi: false }))
  expect(result.output).toContain("'東京'")
  expect(result.output).not.toContain(';')
  await expect(code(job('script', 'const =', 'Format', { script }))).rejects.toThrow(/syntax/)
})

test.each(['HTML','CSS','SCSS'])('safe formatting and minification of %s', async styles => {
  const input = styles === 'HTML' ? '<div>\n <p>  🌍  </p>\n</div>' :
    (styles === 'SCSS' ? '$primary: red;\n' : '') + '.x { content: "  🌍  "; color: red; }'
  for (const mode of ['Format','Minify']) {
    const result = await code(job('styles', input, mode, { styles }))
    expect(result.output).toContain('🌍')
    if (mode === 'Minify') {
      expect(result.output.length).toBeLessThan(input.length)
      expect(result.output).toContain('  🌍  ')
    }
  }
  await expect(code(job('styles', styles === 'HTML' ? '<b></a>' : 'p {', 'Format', { styles }))).rejects.toThrow()
})

test.each(['PostgreSQL', 'MySQL', 'SQLite', 'MariaDB', 'SQL Server'])('SQL %s', async dialect => {
  const result = await formatSql(job('sql', "select '東京' from t where id in (select id from x)", 'Format', { dialect }))
  expect(result.output.match(/SELECT/g)).toHaveLength(2)
  expect(result.output).toContain("'東京'")
  await expect(formatSql(job('sql', 'select (1', 'Format', { dialect }))).rejects.toThrow()
})

test('XML keeps mixed content, namespaces, attributes, comments and preserved space', () => {
  const value = '<r xmlns:c="urn:test"><!-- note --><c:v x="1">a <b/> b</c:v><n>  first\nlast </n><z xml:space="preserve">   </z></r>'
  const { output } = convert(job('xml', value, 'Format'))
  expect(output).toContain('\n  <!-- note -->')
  expect(convert(job('xml', output, 'Minify')).output).toBe(value)
  expect(convert(job('xml', value, 'Validate')).output).toBe(value)
})
test.each(['<a></b>', '<a x="1" x="2"/>', '<!DOCTYPE x SYSTEM "file:///missing"><x/>', '<x>&test;</x>', '<r/><a/>'])('unsafe or malformed XML %s', input => {
  for (const id of ['xml','xmlData']) expect(() => convert(job(id, input, 'XML → JSON'))).toThrow()
})

test('YAML exact numbers and quoted, multiline and nested values round trip', () => {
  const value = '{"a":[90071992547409931234,1.00000000000000000001,1e999,-0,"123","true",null,true,{"x":"東京\\nline 2"}]}'
  const { output } = convert(job('yaml', value, 'JSON → YAML'))
  expect(convert(job('yaml', output, 'YAML → JSON')).output.replace(/\n\s*|: /g, m => m === ': ' ? ':' : '')).toEqual(value)
})
test.each(['x: [a,', 'a: 1\na: 2', 'a: .inf', 'a: &x a\nb: *x', 'true: 2', 'x: !custom foo'])('YAML rejects %s', input => {
  expect(() => convert(job('yaml', input, 'YAML → JSON'))).toThrow()
})
test('CSV round trip supports quotes, delimiters, line breaks, Unicode and formula warnings', () => {
  const data = [{ name: 'a;"🚀\nx', code: '=1+1' }, { name: '李', code: '0002' }]
  const o = { delimiter: 'Semicolon' }
  const result = convert(job('csv', JSON.stringify(data), 'JSON → CSV', o))
  expect(result.warning).toMatch(/Formula/)
  expect(JSON.parse(convert(job('csv', result.output, 'CSV → JSON', o)).output)).toEqual(data)
  const nested = '[{"n":{"id":9007199254740993}}]'
  expect(convert(job('csv', nested, 'JSON → CSV', { nested: 'Flatten' })).table).toEqual([['n.id'], ['9007199254740993']])
  expect(() => convert(job('csv', nested, 'JSON → CSV', { nested: 'Reject' }))).toThrow()
  expect(JSON.parse(convert(job('csv', '1,2', 'CSV → JSON', { headers: false })).output)).toEqual([['1','2']])
  for (const v of ['a,a\n1,2','a,b\n1','a,b\n"bad,2']) expect(() => convert(job('csv', v, 'CSV → JSON'))).toThrow()
})
test('XML conversion preserves scalar text, repeated siblings and namespace attributes', () => {
  const data = { root: { '@_xmlns:a': 'urn:a', 'a:entry': [{ '@_id':'001', name:'  東京 & Paris ' }, { name:'2' }] } }
  const { output } = convert(job('xmlData', JSON.stringify(data), 'JSON → XML'))
  expect(JSON.parse(convert(job('xmlData', output, 'XML → JSON')).output)).toEqual(data)
  expect(convert(job('xmlData', output, 'XML → JSON', { namespaces: false, attributes: false })).output).not.toMatch(/@_|a:/)
  for (const input of ['{"invalid tag":"x"}','{"a":null}', '{"a":[]}', '{"a":1,"b":2}'])
    expect(() => convert(job('xmlData', input, 'JSON → XML'))).toThrow()
})
test.each(['Named','Decimal','Hexadecimal'])('entities %s', entity => {
  const input = '<script>© & 日本 🙂</script>'
  const { output } = convert(job('entities', input, 'Encode', { entity }))
  expect(output).not.toContain('<')
  expect(convert(job('entities', output, 'Decode')).output).toEqual(input)
})
test('large input does not truncate converted text', async () => {
  const large = '界'.repeat(300000)
  expect(convert(job('csv', 'header\n' + large, 'CSV → JSON')).output).toContain(large)
  expect(convert(job('xml', '<r>' + large + '</r>', 'Format')).output).toContain(large)
  expect((await code(job('script', 'const a="' + large + '"', 'Format'))).output).toContain(large)
})

test('HTML minification preserves nonbreaking spaces and raw text', async () => {
  const html = '<div>&nbsp;</div><pre>  a  b   </pre>'
  expect((await code(job('styles', html, 'Minify'))).output).toBe(html)
})
test.each(['yaml','csv','xmlData','xml','entities'])('empty %s input is rejected', id => {
  expect(() => convert(job(id, '', 'Encode'))).toThrow()
})
