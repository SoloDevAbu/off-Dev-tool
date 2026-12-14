import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { ArrowRight, ArrowRightToLine, ArrowLeftFromLine, Clipboard, Copy, Download, FileOutput, GripVertical, Maximize2, Minimize2, Trash2, Upload } from 'lucide-react'
import { Editor } from './Editor'
import { Button } from './ui/button'
import { IconButton } from './ui/common'
import { copy, exportText, mod, paste, type Preferences } from '../platform'
import type { Tool } from '../registry'

export interface Session { input: string; output: string; revision: number }
export const emptySession = { input: '', output: '', revision: 0 }
interface Props {
  tool: Tool
  data: Session
  edit: (change: Partial<Session>) => void
  prefs: Preferences
  setPrefs: (change: Partial<Preferences>) => void
  notify: (message: string, error?: boolean) => void
  run: () => void
  narrow: boolean
  full: string
  setFull: (name: string) => void
}

export function Workspace({ tool, data, edit, prefs, setPrefs, notify, run, narrow, full, setFull }: Props) {
  const [drag, setDrag] = useState<number>()
  const container = useRef<HTMLDivElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const stacked = narrow || prefs.stacked
  const ratio = prefs.ratio
  const clamp = (n: number) => Math.max(25, Math.min(75, Math.round(n)))
  const plain = prefs.plain.includes(tool.id)
  const { input, output } = data
  const update = (input: string) => edit({ input })
  const limit = 2 * 1024 * 1024
  const generation = useRef(0)
  useEffect(() => {
    return () => { generation.current++ }
  }, [data.revision])
  const load = async (read: () => Promise<string>) => {
    const request = ++generation.current
    try {
      const text = await read()
      if (request !== generation.current) return
      if (text.length > limit || text.includes('\0')) throw new Error()
      edit({ input: text.replace(/\r\n?/g, '\n'), revision: data.revision + 1 })
    } catch {
      notify('Could not read text. Use UTF-8 text up to 2 MB or paste with ' + mod + '+V.', true)
    }
  }
  async function save(download: boolean) {
    try {
      if (download) {
        if (await exportText(output)) notify('Output exported')
      } else {
        await copy(output)
        notify('Output copied')
      }
    } catch {
      notify(download ? 'Could not export the file.' : 'Clipboard access failed.', true)
    }
  }

  function panel(name: 'Input' | 'Output', value: string) {
    const isInput = name === 'Input'
    const Mark = isInput ? ArrowRightToLine : ArrowLeftFromLine
    return <section aria-label={name} className="panel" hidden={!!full && full !== name}>
      <div className="panel-head">
        <h2><Mark />{name}</h2>
        {isInput ? <>
          <Button title="Import text file" onClick={() => file.current?.click()}><Upload />Import</Button>
          <Button title="Paste" onClick={() => load(paste)}><Clipboard />Paste</Button>
        </> : <>
          <Button title="Export" disabled={!value} onClick={() => save(true)}><Download />Export</Button>
          <Button title="Copy" disabled={!value} onClick={() => save(false)}><Copy />Copy</Button>
        </>}
        <i />
        <IconButton icon={Trash2} label={'Clear ' + name.toLowerCase()} disabled={!value}
          onClick={() => {
            generation.current++
            edit(isInput ? { input: '', revision: data.revision + 1 } : { output: '' })
          }} />
        <IconButton icon={full ? Minimize2 : Maximize2} label={(full ? 'Restore ' : 'Expand ') + name}
          onClick={() => setFull(full ? '' : name)} />
      </div>
      {isInput || value ? <Editor key={isInput ? data.revision : 'output'} value={value}
        onChange={isInput ? text => { generation.current++; update(text) } : undefined}
        wrap={prefs.wrap} numbers={prefs.numbers} plain={plain} /> :
        <div className="empty output-empty">
          <div className="paper"><FileOutput /></div>
          <h3>No output yet</h3>
          <p>{input ? 'Send your input to see it here.' : 'Add some text to the input panel.'}</p>
        </div>}
      <div className="panel-foot">
        <span>{value ? value.split('\n').length : 0} {value && !value.includes('\n') ? 'line' : 'lines'}</span>
        <span>·</span><span>{value.length} chars</span>
        {isInput ? <Button className="ml-auto" variant="primary" disabled={!input}
          title={mod + '+Enter'} onClick={run}><span>{tool.action}</span><ArrowRight /></Button> :
          <span className="ml-auto">Read only</span>}
      </div>
    </section>
  }

  return <div ref={container} className={'panels ' + (stacked ? 'stacked ' : '') + (full ? 'full' : '')}
    style={{ '--split': (drag ?? ratio) + '%', '--code-size': prefs.fontSize + 'px' } as CSSProperties}>
    <input ref={file} type="file" hidden accept="text/*,.md,.txt,.log,.csv" onChange={event => {
      const item = event.target.files?.[0]
      event.target.value = ''
      if (item) load(async () => {
        if (item.size > limit) throw new Error()
        return new TextDecoder('utf-8', { fatal: true }).decode(await item.arrayBuffer())
      })
    }} />
    {panel('Input', input)}
    {!full && <div role="separator" aria-label="Resize panels" aria-orientation={stacked ? 'horizontal' : 'vertical'}
      aria-valuemin={25} aria-valuemax={75} aria-valuenow={drag ?? ratio} tabIndex={0} className="divider"
      onDoubleClick={() => setPrefs({ ratio: 50 })}
      onKeyDown={event => {
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
          event.preventDefault()
          setPrefs({ ratio: clamp(ratio + (['ArrowRight', 'ArrowDown'].includes(event.key) ? 5 : -5)) })
        }
      }}
      onPointerDown={event => event.currentTarget.setPointerCapture(event.pointerId)}
      onPointerMove={event => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
        const box = container.current!.getBoundingClientRect()
        setDrag(clamp(100 * (stacked ? (event.clientY - box.top) / box.height : (event.clientX - box.left) / box.width)))
      }}
      onPointerCancel={() => setDrag(undefined)}
      onPointerUp={() => { if (drag) setPrefs({ ratio: drag }); setDrag(undefined) }}>
      <GripVertical />
    </div>}
    {panel('Output', output)}
  </div>
}
