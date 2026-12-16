import { cronFields } from '../engine/readings'
import { Readings, type PanelProps } from './Readings'
import { Button } from './ui/button'
import { Zone } from './Zone'

const presets = [
  ['Every 15 minutes', '*/15 * * * *'], ['Weekdays', '30 9 * * MON-FRI'],
  ['Monthly', '0 0 1 * *'], ['Every 30 seconds', '*/30 * * * * *'],
]

export default function CronPanel({ id, input, right, result, options, write, change, copy, navigate }: PanelProps) {
  const tester = id === 'cron'
  const parts = input.trim().split(/\s+/)
  const fields = parts.length === 6 ? cronFields : cronFields.slice(1)
  if (right) return <div className="instrument">
    <div className="clock"><span>Schedule · {options.zone ?? 'UTC'}</span><h3>{result?.description}</h3></div>
    <Readings rows={tester ? result?.runs?.map((date,i) => ['Run ' + (i+1),date]) : result?.readings} copy={copy} />
    {tester && <p>Fixed times run once at a repeated hour and move to the first valid time after a gap on the same day.</p>}
  </div>
  return <div className="instrument">
    <label>Cron expression<input className="mono" placeholder="30 9 * * MON-FRI" value={input} maxLength={256}
      onChange={e => write(e.target.value)}/></label>
    <div className="field-grid cron-fields">{fields.map((label,i) => <label key={label}>{label}
      <input value={parts[i] ?? ''} placeholder="*" maxLength={40} onChange={e => {
        const edited = fields.map((_,n) => (i === n ? e.target.value.trim() : parts[n]) || '*')
        write(edited.join(' '))
      }}/></label>)}</div>
    <div className="chips">
      <Button variant="outline" onClick={() => write(parts.length === 6 ? parts.slice(1).join(' ') : '0 ' + fields.map((_,i) => parts[i] || '*').join(' '))}>
        {parts.length === 6 ? 'Remove seconds' : 'Add seconds'}</Button>
      <Button onClick={() => navigate(tester ? 'explain' : 'cron')}>{tester ? 'Explain fields' : 'Test schedule'}<span aria-hidden>→</span></Button>
    </div>
    <Zone value={options.zone ?? 'UTC'} set={zone => change({zone})} />
    <div><span>Presets</span><div className="chips">{presets.map(([label,expr]) =>
      <Button variant="outline" title={expr} key={expr} onClick={() => write(expr)}>{label}</Button>)}</div></div>
    <p>Use * for any value, commas for lists, hyphens for ranges and / for steps. Restricted day fields use OR. Sunday is 0 or 7.</p>
  </div>
}
