import { useState, useRef } from 'react'
import { Search, type LucideIcon } from 'lucide-react'
import { Modal } from './ui/common'
import { search } from '../registry'

export interface Command { title: string; icon: LucideIcon; keys: string; run: () => void }
export function Palette({ close, commands, open }: {
  close: () => void; commands: Command[]; open: (id: string) => void
}) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const list = useRef<HTMLDivElement>(null)
  const rows = [
    ...search(query).map(tool => ({
      title: tool.title, icon: tool.icon, keys: '', run: () => open(tool.id),
    })),
    ...commands.filter(item => item.title.toLowerCase().includes(query.trim().toLowerCase())),
  ]
  function choose(index: number) {
    if (!rows[index]) return
    close()
    rows[index].run()
  }
  return <Modal title="Command palette" close={close}>
    <div className="search palette-search"><Search />
      <input autoFocus maxLength={120} role="combobox" aria-autocomplete="list" aria-expanded="true"
        aria-controls="commands" aria-activedescendant={rows[active] ? 'command-' + active : undefined} aria-label="Search commands" placeholder="Type a command or tool…" value={query}
        onChange={e => { setQuery(e.target.value); setActive(0); list.current?.scrollTo(0,0) }}
        onKeyDown={event => {
          if (event.nativeEvent.isComposing) return
          if (event.key === 'Enter') choose(active)
          if (!rows.length || !['ArrowDown', 'ArrowUp','Home','End'].includes(event.key)) return
          event.preventDefault()
          const next = event.key === 'Home' ? 0 : event.key === 'End' ? rows.length-1 : (active + (event.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length
          setActive(next)
          list.current?.children[next]?.scrollIntoView({ block: 'nearest' })
        }} />
    </div>
    <div className="results" ref={list} id="commands" role="listbox" aria-label="Commands">
      {rows.map(({ title, icon: Icon, keys }, index) =>
        <button className="row" role="option" tabIndex={-1} id={'command-' + index} aria-selected={active === index} key={title} data-active={active === index} onClick={() => choose(index)}>
          <Icon />{title}{keys && <kbd>{keys}</kbd>}
        </button>)}
    </div>
    {!rows.length && <p role="status">No matching commands</p>}
  </Modal>
}
