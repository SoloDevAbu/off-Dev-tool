import { expect, test } from 'vitest'
import { initial, type Options } from './options'
import { time } from './time'
import { cron } from './cron'
import { color, ratings, readColor } from './color'
import { units } from './readings'
import { wcagContrast } from 'culori'

const job = (id: string, input: string, patch: Partial<Options> = {}) =>
  ({ id, input, second: '', options: { ...initial, ...patch } })
const unix = (input: string, units?: string) => Object.fromEntries(time(job('unix',input,{units})).readings!)
const date = (input: string, occurrence?: string) =>
  time(job('zones',input,{zone: 'America/New_York', destinations: ['UTC','Asia/Kathmandu'], occurrence})).output
const schedule = (input: string, zone = 'UTC', after = '2024-01-01T00:00:00Z') =>
  cron(job('cron',input,{zone}), new Date(after))
const convert = (s: string) => Object.fromEntries(color(job('color',s)).readings!)

test.each(['-1','0','-1000001','1709210096123456789','8640000000000000000000'])('exact epoch round trip %s', value => {
  const result = unix(value,'Nanoseconds')
  expect(unix(result['ISO 8601']).Nanoseconds).toBe(value)
  for (const unit of units) expect(unix(result[unit],unit).Nanoseconds).toBe(value)
})
test('auto units, offsets, leap years and fractional negatives', () => {
  for (const zeros of [0,3,6,9]) expect(unix('1709210096' + '0'.repeat(zeros)).Seconds).toBe('1709210096')
  expect(unix('-0.000000001')['ISO 8601']).toBe('1969-12-31T23:59:59.999999999Z')
  expect(unix('2024-02-29T13:34:56.123456789+01:00').Nanoseconds).toBe('1709210096123456789')
  for (const s of ['2023-02-29','2000-02-30','8640000000000000000001','0.0000000001','NaN','2020-01-01T24:15']) {
    expect(() => unix(s)).toThrow()
  }
})
test('spring gap and repeated hour require a decision', () => {
  expect(() => date('2024-03-10 02:30')).toThrow(/Nonexistent/)
  expect(() => date('2024-11-03 01:30')).toThrow(/Ambiguous/)
  expect(date('2024-11-03 01:30','Earlier')).toContain('05:30:00')
  expect(date('2024-11-03 01:30','Later')).toContain('06:30:00')
  expect(date('2024-07-01 23:00')).toMatch(/UTC\+05:45 · \+1 day/)
  expect(date('2024-07-01 23:00')).toContain('DST')
  expect(time(job('zones','2024-02-29 00:10',{twelve:true})).output).toContain('PM')
  expect(() => time(job('zones','2024-02-29',{destinations:['Bad/City']}))).toThrow(/timezone/)
  expect(() => time(job('zones','2024-02-29',{destinations:Array(13).fill('UTC')}))).toThrow(/12/)
})
test('cron previews and field explanations use the same OR semantics', () => {
  const both = schedule('0 0 1 * MON')
  expect(both.description).toContain(' OR ')
  expect(both.runs[0]).toMatch(/8 Jan/)
  expect(both.runs[4]).toMatch(/1 Feb/)
  expect(schedule('*/15 * * * * *').runs[0]).toContain('00:00:15')
  expect(schedule('0 0 29 FEB *').runs[0]).toMatch(/29 Feb 2024/)
  expect(schedule('0 0 * * 7').runs).toEqual(schedule('0 0 * * SUN').runs)
  expect(schedule('30 2 * * *','America/New_York','2024-03-10T05:00:00Z').runs[0]).toContain('03:00:00')
})
test.each(['0 0 * *','0 0 31 2 *','0 0 * * * * 2027','99 * * * *','0 0 */0 * *','* * * * 8','0 0 * APR-MAR *','0 0 * * MONKEY'])('cron rejects %s', s => {
  expect(() => schedule(s)).toThrow()
})
test('reference colors, transparent alpha and approximate CMYK', () => {
  const red = convert('#ff0000')
  expect(red.HSL).toBe('hsl(0 100% 50%)')
  expect(red.HSV).toBe('hsv(0 100% 100%)')
  expect(red.OKLCH).toMatch(/62.795/)
  expect(red['CMYK ≈']).toBe('device-cmyk(0% 100% 100% 0%)')
  for (const s of ['#7455e880','#000000','#ffffff','#ff0000']) {
    for (const value of Object.values(convert(s))) expect(convert(value).HEX).toBe(s)
  }
  expect(convert('hsv(120, 100%, 100%)').HEX).toBe('#00ff00')
  expect(convert('cmyk(100% 0% 0% 0%)').HEX).toBe('#00ffff')
  expect(() => readColor('oklch(70% 0.5 20)')).toThrow(/gamut/)
  for (const bad of ['hsv(x 1 1)','rgb(300 0 0)','cmyk(2 0 0 0)','☃','<style>']) expect(() => readColor(bad)).toThrow()
})
test.each(['Analogous','Complementary','Triadic','Split complementary','Monochromatic','Shades','Tints','Gradient'])('bounded %s palette, locks and exports', harmony => {
  const options = { harmony, count: 8, locked: {2:'#ffaacc'} }
  const a = color(job('palette','#aa3355',options))
  const b = color(job('palette','#aa3355',{...options, rotation: 30, paletteFormat:'Tailwind'}))
  expect(a.swatches).toHaveLength(8)
  expect(a.output).toContain('--brand-3: #ffaacc')
  expect(JSON.parse(b.output).theme.extend.colors['brand-3']).toBe('#ffaacc')
  expect(b.swatches).not.toEqual(a.swatches)
})
test('contrast uses unrounded WCAG thresholds and composites both layers', () => {
  for (const [i,value] of [4.5,7,3,4.5,3].entries()) {
    expect(ratings(value)[i][1]).toContain('Pass')
    expect(ratings(value-0.0001)[i][1]).toContain('Fail')
  }
  const check = (s:string, patch:Partial<Options>={}) => color(job('contrast',s,patch))
  expect(check('black').ratio).toBeCloseTo(21)
  expect(check('transparent').ratio).toBeCloseTo(1)
  expect(check('#777').ratio).toBeCloseTo(4.478)
  expect(check('rgb(0 0 0 / 50%)',{background:'rgb(255 255 255 / 50%)',backing:'#000'}).ratio)
    .toBeCloseTo(wcagContrast('rgb(25% 25% 25%)','rgb(50% 50% 50%)'))
  expect(() => check('red',{backing:'transparent'})).toThrow(/opaque/)
  expect(wcagContrast(Object.fromEntries(check('#eee').readings!)['Try for 7:1'],'white')).toBeGreaterThanOrEqual(7)
})
test.each(['unix','zones','cron','explain','color','contrast','palette'])('%s bounds empty, invalid and oversized inputs', id => {
  const work = ['cron','explain'].includes(id) ? cron : ['unix','zones'].includes(id) ? time : color
  for (const text of ['', '😀', '0'.repeat(1000000)]) expect(() => work(job(id,text))).toThrow()
})
