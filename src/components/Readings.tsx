import { Copy } from 'lucide-react'
import { IconButton } from './ui/common'
import type { Options, Result } from '../engine/tools'
import type { Rows } from '../engine/readings'
import './readings.css'

export interface PanelProps {
  id: string
  input: string
  right: boolean
  pending: boolean
  result?: Result
  options: Options
  change: (patch: Partial<Options>) => void
  write: (text: string, patch?: Partial<Options>) => void
  copy: (text: string) => void
  navigate: (id: string) => void
}

export function Readings({ rows, copy }: { rows?: Rows, copy: PanelProps['copy'] }) {
  return <div className="readings">{rows?.map(([key,value]) => <div key={key}>
    <div><span>{key}</span><code className={value.startsWith('Pass') ? 'pass' : value.startsWith('Fail') ? 'fail' : ''}>{value}</code></div>
    <IconButton label={'Copy ' + key} icon={Copy} onClick={() => copy(value)} />
  </div>)}</div>
}

export function Choice({ label, values, current, set }: {
  label: string, values: string[], current?: string, set: (s: string) => void
}) {
  return <label>{label}<select aria-label={label} value={current ?? values[0]} onChange={e => set(e.target.value)}>
    {values.map(v => <option key={v}>{v}</option>)}
  </select></label>
}
