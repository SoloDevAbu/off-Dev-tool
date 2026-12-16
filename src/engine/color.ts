import { converter, formatHex, formatHex8, interpolate, parse, wcagContrast, type Rgb } from 'culori'
import type { Job, Options, Result } from './tools'
import { report, type Rows } from './readings'

const rgb = converter('rgb')
const hsl = converter('hsl')
const hsv = converter('hsv')
const oklch = converter('oklch')
const round = (n: number) => Number(n.toFixed(5))
const percent = (n: number) => round(n * 100) + '%'
const hex = (c: Rgb) => (c.alpha ?? 1) < 1 ? formatHex8(c) : formatHex(c)

function extended(input: string) {
  const match = /^(hsv|(?:device-)?cmyk)\(([^()]*)\)$/.exec(input)
  if (!match) return
  const isHsv = match[1] === 'hsv'
  const [body, opacity, ...extra] = match[2].split('/')
  const items = body.trim().split(/\s*,\s*|\s+/)
  if (items.length !== (isHsv ? 3 : 4) || extra.length) return
  function channel(s: string) {
    if (!/^(?:\d+(?:\.\d+)?|\.\d+)%?$/.test(s)) return NaN
    const n = parseFloat(s) / (s.endsWith('%') ? 100 : 1)
    return n <= 1 ? n : NaN
  }
  const alpha = opacity === undefined ? 1 : channel(opacity.trim())
  if (isHsv) {
    const [h,s,v] = items
    if (!/^-?(?:\d+(?:\.\d+)?|\.\d+)(?:deg)?$/.test(h)) return
    return rgb({ mode: 'hsv', h: parseFloat(h), s: channel(s), v: channel(v), alpha })
  }
  // Device-independent approximation without a printer profile.
  const [c,m,y,k] = items.map(channel)
  return rgb({ mode: 'rgb', r: (1-c)*(1-k), g: (1-m)*(1-k), b: (1-y)*(1-k), alpha })
}

export function readColor(raw: string): Rgb {
  if (raw.length > 128) throw new Error('Use a shorter color value.')
  const input = raw.trim().toLowerCase()
  const parsed = extended(input) ?? parse(input)
  const c = parsed && rgb(parsed)
  if (!c || /\bnone\b/.test(input) || ![c.r,c.g,c.b,c.alpha ?? 1].every(Number.isFinite)) {
    throw new Error('Invalid color. Use HEX, CSS, hsv() or cmyk() with percentages.')
  }
  // Allow conversion roundoff at primary colors, never silently clip wide gamut.
  if ([c.r,c.g,c.b].some(v => v < -1e-6 || v > 1.000001)) throw new Error('Outside the sRGB gamut. Reduce chroma or adjust the channels.')
  const clamp = (v: number) => Math.min(1, Math.max(0, v))
  return { ...c, r: clamp(c.r), g: clamp(c.g), b: clamp(c.b) }
}

function convert(c: Rgb) {
  const h = hsl(c), v = hsv(c), o = oklch(c)
  const a = round(c.alpha ?? 1)
  const opacity = a === 1 ? '' : ' / ' + a
  const channels = [c.r,c.g,c.b].map(n => round(n * 255))
  const angles = [round(h.h ?? 0), percent(h.s), percent(h.l)]
  const peak = Math.max(c.r,c.g,c.b)
  const inks = [c.r,c.g,c.b].map(n => peak ? 1 - n / peak : 0)
  const rows: Rows = [
    ['HEX', hex(c)],
    ['RGB', 'rgb(' + channels.join(' ') + opacity + ')'],
    ['RGBA', 'rgba(' + [...channels, a].join(', ') + ')'],
    ['HSL', 'hsl(' + angles.join(' ') + opacity + ')'],
    ['HSLA', 'hsla(' + [...angles, a].join(', ') + ')'],
    ['HSV', 'hsv(' + [round(v.h ?? 0), percent(v.s), percent(v.v)].join(' ') + opacity + ')'],
    ['OKLCH', 'oklch(' + [percent(o.l), round(o.c), round(o.h ?? 0)].join(' ') + opacity + ')'],
    ['CMYK ≈', 'device-cmyk(' + [...inks, 1-peak].map(percent).join(' ') + opacity + ')'],
  ]
  return { ...report('sRGB · CMYK is approximate', rows), swatches: [hex(c)] }
}

function palette(base: Rgb, { harmony = 'Analogous', count = 6, rotation = 0, locked, background = '#f5bc59', paletteFormat = 'CSS' }: Options) {
  if (!Number.isInteger(count) || count < 2 || count > 16) throw new Error('Choose 2–16 colors.')
  const seed = hsl(base)
  const h = (seed.h ?? 0) + rotation
  const start = rgb({ ...seed, h })
  const endpoint = harmony === 'Gradient' ? readColor(background) : readColor(harmony === 'Tints' ? '#fff' : '#000')
  const ramp = interpolate([start, endpoint], 'rgb')
  const offsets: Record<string, number[]> = { Complementary: [0,180], Triadic: [0,120,240], 'Split complementary': [0,150,210] }
  const swatches = Array.from({ length: count }, (_,i) => {
    if (locked?.[i]) return hex(readColor(locked[i]))
    const t = i / (count - 1)
    if (['Shades','Tints','Gradient'].includes(harmony)) return hex(rgb(ramp(t)))
    if (harmony === 'Monochromatic') return hex(rgb({ ...seed, h, l: 0.12 + t * 0.78 }))
    if (harmony === 'Analogous') return hex(rgb({ ...seed, h: h + (i - Math.floor(count / 2)) * Math.min(30, 150/count) }))
    const family = offsets[harmony]
    if (!family) throw new Error('Choose a palette type.')
    const level = Math.floor(i / family.length)
    const l = seed.l + (level % 2 ? 1 - seed.l : -seed.l) * Math.ceil(level/2) / (1 + Math.ceil(count / family.length / 2))
    return hex(rgb({ ...seed, h: h + family[i % family.length], l }))
  })
  const tokens = Object.fromEntries(swatches.map((value,i) => ['brand-' + (i+1), value]))
  const css = Object.entries(tokens).map(([k,v]) => '  --' + k + ': ' + v + ';').join('\n')
  const output = paletteFormat === 'CSS' ? ':root {\n' + css + '\n}' :
    JSON.stringify(paletteFormat === 'JSON' ? tokens : { theme: { extend: { colors: tokens } } }, null, 2)
  return { status: count + ' colors · ' + paletteFormat, endpoint: hex(endpoint), swatches, output, extension: paletteFormat === 'CSS' ? 'css' : 'json' }
}

function over(top: Rgb, bottom: Rgb): Rgb {
  const a = top.alpha ?? 1
  const mix = (key: 'r' | 'g' | 'b') => a * top[key] + (1 - a) * bottom[key]
  return { mode: 'rgb', r: mix('r'), g: mix('g'), b: mix('b') }
}

export function ratings(ratio: number): Rows {
  return [['Normal · AA',4.5],['Normal · AAA',7],['Large · AA',3],['Large · AAA',4.5],['UI · AA',3]].map(
    ([label, threshold]) => [String(label), (ratio >= Number(threshold) ? 'Pass' : 'Fail') + ' · ' + threshold + ':1'])
}

function contrast(ink: Rgb, { background = '#ffffff', backing = '#ffffff' }: Options) {
  const paper = readColor(background), surface = readColor(backing)
  if ((surface.alpha ?? 1) !== 1) throw new Error('Use an opaque backing color.')
  const bg = over(paper, surface)
  const fg = over(ink, bg)
  const ratio = wcagContrast(fg,bg)
  const rows = ratings(ratio)
  for (const target of [4.5,7]) {
    if (ratio >= target) continue
    const ramp = interpolate([fg, wcagContrast('black',bg) >= wcagContrast('white',bg) ? 'black' : 'white'], 'rgb')
    for (let i = 1; i <= 100; i++) {
      const alternative = formatHex(ramp(i / 100))
      if (wcagContrast(alternative,bg) >= target) {
        rows.push(['Try for ' + target + ':1', alternative])
        break
      }
    }
  }
  const label = (Math.floor(ratio * 100) / 100).toFixed(2) + ':1'
  return { ...report('WCAG 2.2 · ' + label, [['Contrast', label], ...rows]), ratio, swatches: [hex(ink), hex(paper), hex(surface), hex(fg), hex(bg)] }
}

export function color({ id, input, options }: Job): Result {
  const c = readColor(input)
  const result = id === 'palette' ? palette(c,options) : id === 'contrast' ? contrast(c,options) : convert(c)
  return { ...result, picker: hex(c) }
}
