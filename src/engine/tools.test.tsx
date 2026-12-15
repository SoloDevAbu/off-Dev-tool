// @vitest-environment node
import { describe, expect, test } from 'vitest'
import { initial, type Options } from './options'
import { processTool } from './tools'
import { formatJson, compareJson } from './json'

const huge = '東京🌍'.repeat(30000)
function run(id: string, mode: string, input: string, options: Partial<Options> = {}) {
  return processTool({ id, input, second: '', options: { ...initial, mode, ...options } })
}

describe('JSON formatter', () => {
  test('preserves exact tokens and supports all indentation styles', () => {
    const json = String.raw`{"a":[-0,900719925474099312345,1.2300e+400],"b":"你好 \u0000  "}`
    for (const indent of ['  ', '    ', '\t']) {
      const output = formatJson(json, indent)
      expect(output).toContain('\n' + indent + '"a"')
      expect(formatJson(output, '')).toBe(json)
    }
    expect(formatJson('  null ')).toBe('null')
  })
  test.each(['', ' ', '01', 'true false', '[1,]', '/*x*/ []', '{"a":1,"a":2}', '{"a":NaN}', '"bad\tstring"', '{"x":}'])('rejects %j', text => {
    expect(() => formatJson(text)).toThrow()
  })
  test('reports missing value and handles large strings', () => {
    expect(() => formatJson('{\n"x":\n}')).toThrow(/Line 3, column 1/)
    expect(formatJson(JSON.stringify(huge))).toBe(JSON.stringify(huge))
  })
})

describe('JSON compare', () => {
  test('ignores object order and compares decimal values losslessly', () => {
    expect(compareJson('{"x":1.00,"b":0}', '{"b":0,"x":10e-1}').marks).toEqual([[], []])
    const { summary, output } = compareJson('{"id":9007199254740992}', '{"id":9007199254740993}')
    expect(summary.modified).toBe(1)
    expect(output).toContain('9007199254740993')
  })
  test('nested paths, Unicode, arrays and special keys', () => {
    const a = '{"__proto__":{"x/y":1},"a":[true,null],"🛠":"x"}'
    const b = '{"__proto__":{"x/y":2},"a":[false],"新":3}'
    const result = compareJson(a, b)
    expect(result.summary).toEqual({ added: 1, removed: 2, modified: 2 })
    expect(JSON.parse(result.output).changes[0].path).toBe('/__proto__/x~1y')
    expect(compareJson('[]', '{}').summary.modified).toBe(1)
  })
  test('invalid and large documents', () => {
    expect(() => compareJson('', '{}')).toThrow(/Original/)
    expect(() => compareJson('null', '{')).toThrow(/Revised/)
    const input = JSON.stringify(Array.from({ length: 10000 }, (_, i) => i))
    expect(compareJson(input, input).summary.modified).toBe(0)
  })
})

describe('Base64', () => {
  test('standard, URL-safe, UTF-8 and file bytes', () => {
    for (const urlSafe of [true, false]) {
      const encoded = run('base64', 'Encode', huge, { urlSafe }).output
      expect(run('base64', 'Decode', encoded, { urlSafe }).output).toBe(huge)
    }
    const file = Uint8Array.of(255, 254, 0, 48)
    const encoded = processTool({ id: 'base64', input: '', file, second: '', options: { ...initial, mode: 'Encode' } })
    expect(run('base64', 'Decode', encoded.output).bytes).toEqual(file)
    expect(run('base64', 'Decode', '77u/YQ==').output).toBe('\uFEFFa')
  })
  test.each(['', 'A', '++**', 'ab=cd', 'YQ=', 'YR==', '____'])('invalid %j', text => {
    expect(() => run('base64', 'Decode', text)).toThrow()
  })
})

describe('URL', () => {
  test('complete URLs versus components', () => {
    const url = 'https://example.org/a b?q=中文#π'
    for (const mode of ['URL', 'component']) {
      const escaped = run('url', 'Encode ' + mode, url).output
      expect(escaped.includes('://')).toBe(mode === 'URL')
      expect(run('url', 'Decode ' + mode, escaped).output).toBe(url)
    }
    const encoded = run('url', 'Encode component', huge).output
    expect(run('url', 'Decode component', encoded).output).toBe(huge)
  })
  test('duplicate and empty parameters, invalid input', () => {
    const parsed = JSON.parse(run('url', 'Parse URL', 'https://test.local/a?q=a+b&q=#l').output)
    expect(parsed.parameters).toEqual([{ name: 'q', value: 'a b' }, { name: 'q', value: '' }])
    for (const bad of ['', 'relative', 'https://a/%GG']) expect(() => run('url', 'Parse URL', bad)).toThrow()
    expect(() => run('url', 'Decode component', '%ff')).toThrow()
  })
})

describe('JWT', () => {
  function jwt(claims: unknown) {
    const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')
    return part({ alg: 'HS256', typ: 'JWT' }) + '.' + part(claims) + '.YWJj'
  }
  test('decodes a large Unicode payload and numeric dates without trusting the signature', () => {
    const result = run('jwt', 'Decode', jwt({ sub: huge, nbf: 1, iat: 0, exp: 2 }))
    const output = JSON.parse(result.output)
    expect(output.payload.sub).toBe(huge)
    expect(output.timestamps['Issued at']).toBe('1970-01-01T00:00:00.000Z')
    expect(result.expires).toBe(2)
    expect(result.status).toContain('HS256')
  })
  test('rejects malformed tokens', () => {
    for (const bad of ['', 'a.b', 'e30.e30.xyz', jwt({ iat: 'now' }), jwt([]), jwt({}) + '.']) {
      expect(() => run('jwt', 'Decode', bad)).toThrow()
    }
  })
})

describe('UUID', () => {
  test.each(['v1', 'v4', 'v7'] as const)('generates and validates %s', version => {
    const { ids, output } = run('uuid', 'Generate', '', { version, quantity: '10000', compact: true, upper: true, asJson: true })
    expect(new Set(ids).size).toBe(10000)
    expect(JSON.parse(output)[0]).toMatch(/^[0-9A-F]{32}$/)
    expect(run('uuid', 'Validate', ids![0]).output).toContain('version ' + version[1])
  })
  test('rejects invalid quantities and malformed identifiers', () => {
    for (const quantity of ['0', '-2', '1.5', '', '10001']) expect(() => run('uuid', 'Generate', '', { quantity })).toThrow()
    for (const text of ['', huge, 'x', '----']) expect(() => run('uuid', 'Validate', text)).toThrow()
  })
})
