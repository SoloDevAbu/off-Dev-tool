import { useState } from 'react'
import { Button } from './ui/button'

// One bounded list for this webview. Offset data lives only for one job.
let catalog: string[] | undefined
export function Zone({ value, set, add }: { value?: string, set: (zone: string) => void, add?: boolean }) {
  const [query, search] = useState<string>()
  const zones = catalog ??= Array.from(new Set(['UTC', Intl.DateTimeFormat().resolvedOptions().timeZone,
    ...Intl.supportedValuesOf('timeZone')]))
  const choices = query === undefined ? [] : zones.filter(z =>
    z.toLowerCase().replaceAll('_',' ').includes(query.trim().toLowerCase().replaceAll('_',' '))).slice(0,8)
  const choose = (name: string) => { set(name); search(undefined) }
  return <div className="zone" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) search(undefined) }}>
    <label>{add ? 'Add location' : 'Timezone'}
      <input value={query ?? value ?? ''} placeholder="Search city or timezone" onFocus={e => { e.target.select(); search('') }}
        onKeyDown={e => {
          if (e.key === 'Escape') search(undefined)
          if (e.key === 'Enter' && query) choose(choices[0] ?? query.trim())
        }} onChange={e => search(e.target.value)} />
    </label>
    {query !== undefined && <div className="zone-list">
      {(choices.length ? choices : [query.trim()]).map(name => <Button key={name}
        onMouseDown={e => e.preventDefault()} onClick={() => choose(name)}>{name}</Button>)}
    </div>}
  </div>
}
