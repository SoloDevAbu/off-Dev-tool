// @vitest-environment node
import { createHash, createHmac } from 'node:crypto'
import { expect, test } from 'vitest'
import { initial, type Options } from './options'
import { generate } from './generate'
import { algorithms, security } from './security'
import { strength } from './strength'
import { mock } from './mock'
import { payload, qr } from './qr'

const settings = (patch: Partial<Options> = {}) => ({ ...initial, mode: 'Generate', ...patch })

test('passwords honor every group, length and exclusion without modulo bias', () => {
  const result = generate('password', '', settings({ quantity: '100', exclude: true }))
  for (const value of result.ids!) {
    expect(value).toHaveLength(20)
    for (const pattern of [/[A-Z]/, /[a-z]/, /[0-9]/, /[^a-z0-9]/i]) expect(value).toMatch(pattern)
    expect(value).not.toMatch(/[0O1Il|]/)
  }
  expect(() => generate('password', '', settings({ length: '3' }))).toThrow()
  expect(() => generate('password', '', settings({ digits: false, symbols: false, uppercase: false, lowercase: false }))).toThrow()
  expect(generate('password', '', settings({ alphabet: 'Custom', custom: '東京京' })).status).toContain('20 bits')
})

test('secure tokens support Unicode and fixed alphabets and reject oversized batches', () => {
  for (const [alphabet, pattern] of Object.entries({ Numeric: /^\d+$/, Alphabetic: /^[a-z]+$/i, Alphanumeric: /^[a-z0-9]+$/i, Hexadecimal: /^[0-9a-f]+$/, Custom: /^[🌍界]+$/u })) {
    const { output } = generate('random', '', settings({ alphabet, custom: '🌍界', length: '4096' }))
    expect(output).toMatch(pattern)
    expect([...output]).toHaveLength(4096)
  }
  for (const v of [{ alphabet: 'Custom' }, { quantity: '' }, { quantity: '10000', length: '2000' }])
    expect(() => generate('random', '', settings(v))).toThrow()
})

test('ULIDs are unique, ordered within a monotonic batch and validate timestamps', () => {
  for (const monotonic of [true, false]) {
    const { ids } = generate('ulid', '', settings({ monotonic, quantity: '1000' }))
    expect(new Set(ids).size).toBe(1000)
    if (monotonic) expect(ids).toEqual([...ids!].sort())
  }
  const read = (v: string) => generate('ulid', v, settings({ mode: 'Validate' }))
  expect(read('00000000000000000000000000').output).toContain('1970-01-01')
  for (const v of ['', '🏠', 'Z'.repeat(26), 'I'.repeat(26)]) expect(() => read(v)).toThrow()
})

test.each(algorithms)('%s matches standard abc, empty, Unicode and multi-chunk binary digests', async algorithm => {
  const options = settings({ algorithm })
  const digest = (v: string | Buffer) => createHash(algorithm.replace('-', '')).update(v).digest('hex')
  for (const input of ['abc', '', '⛄🌍']) {
    const expected = digest(input)
    const result = await security({ id: 'hash', input, second: '', options: { ...options, expected } })
    expect(result.output).toBe(expected)
    expect(result.status).toContain('Verified')
  }
  const buffer = Buffer.alloc(4 * 1024 * 1024 + 3, 255)
  const result = await security({ id: 'hash', input: '', second: '', options, source: new File([new Uint8Array(buffer)], 'test') })
  expect(result.output).toBe(digest(buffer))
})

test.each(algorithms.slice(2))('HMAC %s RFC 4231 case 1 and independent verification', async algorithm => {
  const key = Buffer.alloc(20, 11)
  const input = 'Hi There'
  const expected = createHmac(algorithm.replace('-', ''), key).update(input).digest('hex')
  const vectors: Record<string, string> = {
    'SHA-256': 'b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7',
    'SHA-384': 'afd03944d84895626b0825f4ab46907f15f9dadbe4101ec682aa034c7cebc59cfaea9ea9076ede7f4af152e8b2fa9cb6',
    'SHA-512': '87aa7cdea5ef619d4ff0b4241a1d6cb02379f4e2ce4ec2787ad0b30545e17cdedaa833b7d6b8a702038b274eaea3f4e4be9d914eeb61f1702e696c203a126854',
  }
  expect(expected).toBe(vectors[algorithm])
  const sign = (patch: Partial<Options>) => security({ id: 'hmac', input, second: '', options: settings({ algorithm, expected, ...patch }) })
  for (const [keyFormat, secret] of [['Hex', key.toString('hex')], ['Base64', key.toString('base64')], ['UTF-8', key.toString()]]) {
    expect(await sign({ keyFormat, secret })).toMatchObject({ output: expected, status: expect.stringContaining('Verified') })
  }
  expect((await sign({ secret: '違う' })).status).toContain('Mismatch')
  await expect(sign({ secret: 'zz', keyFormat: 'Hex' })).rejects.toThrow()
  await expect(sign({ secret: '' })).rejects.toThrow()
})

test('mock data is seeded, selectable, bounded and exportable without regenerating', () => {
  const o = settings({ seed: '0', locale: 'fr', quantity: '120', columns: ['Name', 'City'] })
  const a = mock(o)
  expect(mock(o).output).toEqual(a.output)
  expect(a.rows).toHaveLength(101)
  expect(JSON.parse(a.output)).toHaveLength(120)
  expect(a.exports?.CSV).toContain('"Name","City"')
  expect(a.exports?.Text).toContain('Name\tCity')
  expect(() => mock({ ...o, columns: [] })).toThrow()
  expect(() => mock({ ...o, seed: 'x' })).toThrow()
})

test('QR payloads escape credentials and contacts and reject invalid configurations', async () => {
  expect(payload('', settings({ mode: 'Wi-Fi', network: 'a;b', secret: 'a,b' }))).toBe('WIFI:T:WPA;S:a\\;b;P:a\\,b;;')
  expect(payload('', settings({ mode: 'Contact', person: 'Ana' }))).toContain('FN:Ana')
  expect((await qr('日本語', settings())).svg).toContain('width="512"')
  await expect(qr('x'.repeat(8000), settings())).rejects.toThrow()
  await expect(qr('', settings())).rejects.toThrow()
  await expect(qr('invalid', settings({ mode: 'URL' }))).rejects.toThrow()
})

test('strength estimates flag predictable passwords without returning the secret', () => {
  const weak = strength('password123')
  expect(weak.rating).toBeLessThan(2)
  expect(weak.output).toContain('dictionary')
  expect(weak.output).not.toContain('password123')
  expect(strength('東京☆swift-birch-28^aT').rating).toBeGreaterThan(weak.rating!)
  expect(() => strength('')).toThrow()
  expect(() => strength('a'.repeat(257))).toThrow()
})

test('Base64 HMAC and checksums verify Unicode, empty inputs and malformed expectations', async () => {
  const secret = '密钥'
  for (const input of ['', '東京🌍']) {
    const expected = createHmac('sha256', secret).update(input).digest('base64')
    const options = settings({ secret, expected, format: 'Base64' })
    const job = { id: 'hmac', options, input, second: '' }
    expect(await security(job)).toMatchObject({ output: expected, status: expect.stringContaining('Verified') })
    await expect(security({ ...job, options: { ...options, expected: '?' } })).rejects.toThrow()
    const checksum = createHash('sha256').update(input).digest('base64')
    expect(await security({ ...job, id: 'hash', options: { ...options, expected: checksum } })).toMatchObject({ output: checksum, status: expect.stringContaining('Verified') })
  }
})

test('BLAKE3 official vectors, browser file fallback and native digest forwarding',async () => {
  const empty = 'af1349b9f5f9a1a6a0404dea36dcc9499bcb25c9adc112b7cc9a93cae41f3262'
  const abc = '6437b3ac38465133ffb63b75273a8db548c558465d79db03fd359c6cd5bd9d85'
  const base = {id:'hash', input:'', second:'', options:settings({algorithm:'BLAKE3'})}
  expect((await security(base)).output).toBe(empty)
  expect((await security({...base,input:'abc'})).output).toBe(abc)
  const b64 = Buffer.from(abc,'hex').toString('base64')
  const result=await security({...base,digests:['','','','','',abc],options:{...base.options,format:'Base64',expected:b64}})
  expect(result.output).toBe(b64)
  expect(result.status).toContain('Verified')
  expect((await security({...base,source:new File(['abc'],'fixture')})).output).toBe(abc)
  expect((await security({...base,blake3:abc})).output).toBe(abc)
  await expect(security({...base,id:'hmac'})).rejects.toThrow()
})
