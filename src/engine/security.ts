import { Base64 } from 'js-base64'
import { blake3 } from '@noble/hashes/blake3.js'
import { md5, sha1 } from '@noble/hashes/legacy.js'
import { sha256, sha384, sha512 } from '@noble/hashes/sha2.js'
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js'
import { base64Bytes, type Job, type Result } from './tools'

export const algorithms = ['MD5', 'SHA-1', 'SHA-256', 'SHA-384', 'SHA-512']
const utf8 = new TextEncoder()
function parse(value: string, format: string) {
  if (format === 'UTF-8') return utf8.encode(value)
  try {
    return new Uint8Array(format === 'Hex' ? hexToBytes(value.trim()) : base64Bytes(value, false))
  } catch { throw new Error('Invalid ' + format + ' input. Check the alphabet and length.') }
}

export async function security({ id, input, options: o, source, digests, blake3: nativeBlake }: Job): Promise<Result> {
  const index = o.algorithm === "BLAKE3" && id === "hash" ? algorithms.length : algorithms.indexOf(o.algorithm)
  const hmac = id === 'hmac'
  if (index < 0 || (hmac && index < 2)) throw new Error('Unsupported algorithm.')
  const expected = o.expected.trim() ? parse(o.expected, o.format) : undefined
  let bytes: Uint8Array
  let matched: boolean | undefined
  if (hmac) {
    if (!o.secret || (o.keyFormat !== 'UTF-8' && !o.secret.trim())) throw new Error('Enter a secret key.')
    const key = await crypto.subtle.importKey('raw', parse(o.secret, o.keyFormat),
      { name: 'HMAC', hash: o.algorithm }, false, ['sign', 'verify'])
    const message = utf8.encode(input)
    bytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, message))
    if (expected) matched = await crypto.subtle.verify('HMAC', key, expected, message)
  } else {
    if (nativeBlake) bytes = hexToBytes(nativeBlake)
    else if (digests) bytes = hexToBytes(digests[index])
    else if (source) {
      // Browser preview fallback. Desktop streams the selected file through RustCrypto.
      const hash = [md5, sha1, sha256, sha384, sha512, blake3][index].create()
      for (let start = 0; start < source.size; start += 1048576) {
        hash.update(new Uint8Array(await source.slice(start, start + 1048576).arrayBuffer()))
      }
      bytes = hash.digest()
    } else {
      const text = utf8.encode(input)
      bytes = o.algorithm === "BLAKE3" ? blake3(text) : index === 0 ? md5(text) : new Uint8Array(await crypto.subtle.digest(o.algorithm, text))
    }
    if (expected) matched = bytesToHex(bytes) === bytesToHex(expected)
  }
  const output = o.format === 'Hex' ? bytesToHex(bytes) : Base64.fromUint8Array(bytes)
  const status = (hmac ? 'HMAC-' + o.algorithm.replace('-', '') : o.algorithm) +
    (matched === undefined ? ' · Ready' : matched ? ' · Verified match' : ' · Mismatch')
  return { output, status }
}
