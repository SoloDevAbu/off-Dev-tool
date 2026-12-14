import { useState, useRef } from 'react'
import { Search, type LucideIcon } from 'lucide-react'
import { Modal } from './ui/common'
import { findTool, search } from '../registry'

export interface Command { title: string; icon: LucideIcon; keys: string; run: () => void }
export function Palette({ close, commands, open }: {
  close: () => void; commands: Command[]; open: (id: string) => void
}) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const list = useRef<HTMLDivElement>(null)
  const rows = [
    ...search(query).filter(entry => findTool(entry.id)).map(tool => ({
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
      <input autoFocus aria-label="Search commands" placeholder="Type a command or tool…" value={query}
        onChange={e => { setQuery(e.target.value); setActive(0) }}
        onKeyDown={event => {
          if (event.key === 'Enter') choose(active)
          if (!rows.length || !['ArrowDown', 'ArrowUp'].includes(event.key)) return
          event.preventDefault()
          const next = (active + (event.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length
          setActive(next)
          list.current?.children[next]?.scrollIntoView({ block: 'nearest' })
        }} />
    </div>
    <div className="results" ref={list}>
      {rows.map(({ title, icon: Icon, keys }, index) =>
        <button className="row" key={title} data-active={active === index} onClick={() => choose(index)}>
          <Icon />{title}{keys && <kbd>{keys}</kbd>}
        </button>)}
      {!rows.length && <p>No matching commands</p>}
    </div>
  </Modal>
}
