import { memo, useState } from 'react'
import { fields, type Options } from '../engine/options'
import type { Result } from '../engine/tools'

interface Props {
  id: string
  o: Options
  change: (patch: Partial<Options>) => void
  toolbar?: boolean
}

export function UtilityFields({ id, o, change, toolbar }: Props) {
  function field(key: keyof Options, label: string, type = 'text', hint = '') {
    return <label>{label}<input type={type} spellCheck={false} autoComplete="off"
      placeholder={hint} value={String(o[key])} aria-label={label}
      onChange={event => change({ [key]: event.target.value })} /></label>
  }
  function select(key: keyof Options, label: string, list: string[]) {
    return <label>{label}<select aria-label={label} value={String(o[key])}
      onChange={event => change({ [key]: event.target.value })}>
      {list.map(value => <option key={value} value={value}>{id === 'password' && value === 'Alphanumeric' ? 'Selected groups' : value}</option>)}
    </select></label>
  }
  function check(key: keyof Options, label: string) {
    return <label><input type="checkbox" checked={Boolean(o[key])} onChange={() => change({ [key]: !o[key] })} />{label}</label>
  }
  if (toolbar) {
    if (id === 'hash' || id === 'hmac') return <>
      {select('algorithm', 'Algorithm', [...(id === 'hash' ? ['MD5', 'SHA-1'] : []), 'SHA-256', 'SHA-384', 'SHA-512', ...(id === 'hash' ? ['BLAKE3'] : [])])}
      {select('format', 'Output', ['Hex', 'Base64'])}
      {['MD5', 'SHA-1'].includes(o.algorithm) && <strong>Legacy · Insecure for security purposes</strong>}
    </>
    if (id === 'qr') return <>
      {field('size', 'Pixels', 'number')}{select('correction', 'Correction', ['L', 'M', 'Q', 'H'])}
      {field('dark', 'Foreground', 'color')}{field('light', 'Background', 'color')}
      {select('imageType', 'Export as', ['PNG', 'SVG'])}
    </>
    if (id === 'strength') return <span>Local analysis · Password stays in memory</span>
    return null
  }
  const quantity = field('quantity', 'Quantity', 'number')
  const password = id === 'password'
  const format = ['Hex', 'Base64']
  return <div className={'utility-fields ' + (['hmac', 'hash'].includes(id) ? 'inline-fields' : '')}>
    {(password || id === 'random') && <>
      <div className="pair">{field('length', 'Length', 'number')}{quantity}</div>
      {select('alphabet', 'Character set', password ? ['Alphanumeric', 'Custom'] : ['Alphabetic', 'Numeric', 'Alphanumeric', 'Hexadecimal', 'Custom'])}
      {o.alphabet === 'Custom' ? field('custom', 'Custom characters') : password &&
        <div className="checks">{check('uppercase', 'Uppercase')}{check('lowercase', 'Lowercase')}
          {check('digits', 'Numbers')}{check('symbols', 'Symbols')}</div>}
      {password && <div className="checks">{check('exclude', 'Exclude ambiguous (0 O 1 I l |)')}</div>}
      <p>Secure random selection · Up to 4,096 characters per value</p>
    </>}
    {id === 'mock' && <>
      <div className="pair">{quantity}{select('locale', 'Locale', ['en', 'de', 'fr'])}</div>
      <div className="pair">{field('seed', 'Seed', 'number', 'Optional')}{select('fileType', 'Export as', ['JSON', 'CSV', 'Text'])}</div>
      <h3>Fields</h3><div className="checks">{fields.map(name =>
        <label key={name}><input type="checkbox" checked={o.columns.includes(name)} onChange={event =>
          change({ columns: event.target.checked ? [...o.columns, name] : o.columns.filter(item => item !== name) })} />{name}</label>)}</div>
      <p>Use a seed to reproduce the same records.</p>
    </>}
    {id === 'ulid' && <>{quantity}<div className="checks">{check('monotonic', 'Monotonic order within batch')}</div>
      <p>Generate time-sortable 26-character identifiers.</p></>}
    {id === 'strength' && <>{field('secret', 'Password', 'password', 'Enter a password')}
      <p>Common English passwords, dictionary words and keyboard patterns are checked offline.</p></>}
    {id === 'hmac' && <div className="pair">{field('secret', 'Secret key', 'password')}{select('keyFormat', 'Key format', ['UTF-8', ...format])}</div>}
    {(id === 'hmac' || id === 'hash') && field('expected', id === 'hash' ? 'Expected checksum' : 'Expected signature', 'text', 'Optional · ' + o.format)}
    {id === 'qr' && o.mode === 'Wi-Fi' && <>
      {field('network', 'Network name')}{select('security', 'Security', ['WPA', 'WEP', 'nopass'])}
      {o.security !== 'nopass' && field('secret', 'Wi-Fi password', 'password')}
      <p>Anyone with this code can read the credentials.</p></>}
    {id === 'qr' && o.mode === 'Contact' && <>
      {field('person', 'Full name')}{field('phone', 'Phone')}{field('email', 'Email')}</>}
  </div>
}

function Records({ rows }: { rows: string[][] }) {
  const [page, setPage] = useState(0)
  const offset = page * 25
  return <>
    {rows.length > 26 && <div className="paging">
      <button disabled={!page} onClick={() => setPage(page - 1)}>Previous</button>
      {offset + 1}–{Math.min(offset + 25, rows.length - 1)} of {rows.length - 1}
      <button disabled={offset + 26 >= rows.length} onClick={() => setPage(page + 1)}>Next</button>
    </div>}
    <div className="records" key={page}><table>
      <thead><tr>{rows[0].map((name, i) => <th key={i}>{name}</th>)}</tr></thead>
      <tbody>{rows.slice(offset + 1, offset + 26).map((row, i) =>
        <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody>
    </table></div>
  </>
}

export const Preview = memo(function Preview({ result }: { result: Result }) {
  if (result.svg) return <div className="qr-preview"><img alt="QR preview" src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(result.svg)} /></div>
  const rows = result.rows ?? result.table
  if (rows) return <Records rows={rows} />
  return <div className="analysis">
    <h3>{result.status}</h3><meter min={0} max={5} low={3} high={4} optimum={5} value={(result.rating ?? 0) + 1} />
    {result.details?.map((line, i) => <p key={i}>{line}</p>)}
  </div>
})
