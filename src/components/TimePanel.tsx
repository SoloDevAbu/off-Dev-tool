import { useEffect, useState } from 'react'
import { Copy, X } from 'lucide-react'
import { defaultZones, units } from '../engine/readings'
import { Choice, Readings, type PanelProps } from './Readings'
import { Button } from './ui/button'
import { IconButton } from './ui/common'
import { Zone } from './Zone'

function Clock({ write, copy }: Pick<PanelProps,'write'|'copy'>) {
  const [paused, pause] = useState(false)
  const [now, set] = useState(Date.now)
  useEffect(() => {
    if (paused) return
    let timer: number | undefined
    function stop() { window.clearInterval(timer) }
    function sync() {
      stop()
      if (document.hidden || !document.hasFocus()) return
      set(Date.now())
      timer = window.setInterval(() => set(Date.now()), 1000)
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('focus', sync)
    window.addEventListener('blur', stop)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('focus', sync)
      window.removeEventListener('blur', stop)
    }
  }, [paused])
  const value = String(Math.floor(now / 1000))
  return <div className="clock">
    <span>Current Unix seconds</span>
    <div className="flex items-center gap-2 flex-wrap"><strong>{value}</strong>
      <IconButton icon={Copy} label="Copy current timestamp" onClick={() => copy(value)} />
      <Button onClick={() => pause(!paused)}>{paused ? 'Resume' : 'Pause'}</Button>
      <Button variant="outline" onClick={() => write(value, { units: 'Seconds' })}>Use time</Button>
    </div>
  </div>
}

export default function TimePanel({ id, input, right, result, options: o, write, change, copy }: PanelProps) {
  const unix = id === 'unix'
  const zones = o.destinations ?? defaultZones
  if (right) return <div className="instrument"><Readings rows={result?.readings} copy={copy}/></div>
  return <div className="instrument">
    {unix && <Clock write={write} copy={copy}/>}
    <label>{unix ? 'Unix timestamp or ISO date' : 'Local date and time'}
      <input className="mono" value={input} maxLength={128} onChange={e => write(e.target.value, { occurrence: undefined })}
        placeholder={unix ? '1709210096 or 2024-02-29T12:34:56Z' : 'YYYY-MM-DD HH:mm:ss'} />
    </label>
    {unix ? <>
      <Choice label="Numeric input unit" values={['Auto', ...units]} current={o.units} set={units => change({ units })}/>
      <p>Auto uses the digit count. Choose the unit for short historical timestamps. Dates without an offset use UTC.</p>
    </> : <>
      <Zone value={o.zone ?? 'UTC'} set={zone => change({zone, occurrence: undefined})}/>
      <div className="field-grid">
        <Choice label="Repeated hour" values={['Ask','Earlier','Later']} current={o.occurrence} set={v => change({ occurrence: v === 'Ask' ? undefined : v })}/>
        <Choice label="Clock" values={['24 hours','12 hours']} current={o.twelve ? '12 hours' : '24 hours'} set={s => change({ twelve: s === '12 hours' })}/>
      </div>
      {zones.length < 12 && <Zone add set={name => change({destinations: [...new Set([...zones,name])]})}/>}
      <div className="chips">{zones.map(name => <Button variant="outline" key={name} title={'Remove ' + name}
        onClick={() => change({destinations: zones.filter(z => z !== name)})}>{name}<X /></Button>)}</div>
      <p>Date differences are relative to the source location.</p>
    </>}
  </div>
}
