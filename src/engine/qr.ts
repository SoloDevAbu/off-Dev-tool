import QRCode from 'qrcode'
import { integer } from './generate'
import type { Options, Result } from './tools'

export function payload(input: string, o: Options) {
  if (o.mode === 'Wi-Fi') {
    if (!o.network || (o.security !== 'nopass' && !o.secret)) throw new Error('Enter the network name and Wi-Fi password.')
    const escape = (s: string) => s.replace(/[\\;,":]/g, '\\$&')
    return 'WIFI:T:' + o.security + ';S:' + escape(o.network) + (o.security === 'nopass' ? '' : ';P:' + escape(o.secret)) + ';;'
  }
  if (o.mode === 'Contact') {
    if (!o.person.trim()) throw new Error('Enter a contact name.')
    const clean = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')
    return ['BEGIN:VCARD', 'VERSION:3.0', 'N:' + clean(o.person) + ';;;;', 'FN:' + clean(o.person),
      o.phone && 'TEL:' + clean(o.phone), o.email && 'EMAIL:' + clean(o.email), 'END:VCARD'].filter(Boolean).join('\r\n')
  }
  if (o.mode === 'URL') {
    try {
      if (!['http:', 'https:'].includes(new URL(input).protocol)) throw new Error()
    } catch { throw new Error('Enter a complete HTTP or HTTPS URL.') }
  }
  if (!input) throw new Error('Enter text to encode.')
  return input
}

export async function qr(input: string, o: Options): Promise<Result> {
  const text = payload(input, o)
  const width = integer(o.size, 'Size', 2048, 128)
  if (text.length > 7089) throw new Error('Content is too long for a QR code.')
  if (o.dark === o.light || ![o.dark, o.light].every(c => /^#[0-9a-f]{6}$/i.test(c))) throw new Error('Choose contrasting colors.')
  const options = { width, margin: 4, errorCorrectionLevel: o.correction as QRCode.QRCodeErrorCorrectionLevel,
    color: { dark: o.dark, light: o.light } }
  try {
    const svg = await QRCode.toString(text, { ...options, type: 'svg' })
    const modules = Number(svg.match(/viewBox="0 0 (\d+)/)?.[1])
    if (width < modules) throw new Error()
    return { svg, output: svg, status: width + ' × ' + width + ' px · Correction ' + o.correction }
  } catch { throw new Error('Shorten the content, increase dimensions or lower error correction.') }
}
