import { lazy, Suspense, memo, useEffect, useRef, useState, type CSSProperties } from 'react'
import { ArrowRight, ArrowRightToLine, ArrowLeftFromLine, Clipboard, Copy, Download, FileOutput, GripVertical, Maximize2, Minimize2, Trash2, Upload, X } from 'lucide-react'
import { Editor } from './Editor'
import { Button } from './ui/button'
import { IconButton } from './ui/common'
import { ToolOptions } from './ToolOptions'
import { copy, exportText, mod, paste, type Preferences } from '../platform'
import type { Tool } from '../registry'
import { initial, type Options } from '../engine/options'
import type { Result } from '../engine/tools'
import { desktop, cancelChecksums, selectChecksums, saveQR } from '../platform'
import { UtilityFields, Preview } from './UtilityFields'
import MockEngine from '../engine/mock.worker?worker'
import StrengthEngine from '../engine/strength.worker?worker'
import CodeEngine from '../engine/code.worker?worker'
import DataEngine from '../engine/data.worker?worker'
import SqlEngine from '../engine/sql.worker?worker'
import MarkdownEngine from '../engine/markdown.worker?worker'
import TextEngine from '../engine/text.worker?worker'
import SchemaEngine from '../engine/schema.worker?worker'
import TimeEngine from '../engine/time.worker?worker'
import CronEngine from '../engine/cron.worker?worker'
import ColorEngine from '../engine/color.worker?worker'
import Engine from '../engine/worker?worker'

import type { Session } from '../session'

const interactive = {
  time: lazy(() => import('./TimePanel')),
  cron: lazy(() => import('./CronPanel')),
  color: lazy(() => import('./ColorPanel')),
}

interface Props {
  navigate: (id: string) => void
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

function Expiry({ seconds }: { seconds: number }) {
  const [expired, setExpired] = useState(() => Date.now() >= seconds * 1000)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    function check() {
      const remaining = seconds * 1000 - Date.now()
      setExpired(remaining <= 0)
      if (remaining > 0) timer = setTimeout(check, Math.min(remaining, 2147483647))
    }
    check()
    return () => clearTimeout(timer)
  }, [seconds])
  return <strong>{expired ? 'Expired' : 'Not expired'}</strong>
}

const Counts = memo(function Counts({ value }: { value: string }) {
  let lines = value ? 1 : 0
  for (let i = value.indexOf('\n'); i !== -1; i = value.indexOf('\n', i + 1)) lines++
  return <><span>{lines} {lines === 1 ? 'line' : 'lines'}</span><span>·</span><span>{value.length} chars</span></>
})

function IdList({ ids, copyOne, noun }: { noun: string; ids: string[]; copyOne: (id: string) => void }) {
  const [index, setIndex] = useState(0)
  const start = Math.min(index, Math.floor((ids.length - 1) / 50) * 50)
  return <div className="id-list">
    {ids.length > 50 && <div className="paging">
      <Button disabled={!start} onClick={() => setIndex(start - 50)}>Previous</Button>
      {start + 1}–{Math.min(start + 50, ids.length)} of {ids.length}
      <Button disabled={start + 50 >= ids.length} onClick={() => setIndex(start + 50)}>Next</Button>
    </div>}
    {ids.slice(start, start + 50).map((id, i) => <div className="id-item" key={i}>
      <code>{id}</code><IconButton label={'Copy ' + noun + ' ' + (start + i + 1)} icon={Copy} onClick={() => copyOne(id)} />
    </div>)}
  </div>
}

export function Workspace({ navigate, tool, data, edit, prefs, setPrefs, notify, run, narrow, full, setFull }: Props) {
  const [drag, setDrag] = useState<number>()
  const container = useRef<HTMLDivElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const target = useRef(false)
  const stacked = narrow || prefs.stacked
  const ratio = prefs.ratio
  const clamp = (n: number) => Math.max(25, Math.min(75, Math.round(n)))
  const { input, output, second, result, request } = data
  const options = data.options ?? { ...initial, mode: tool.action }
  const Interactive = tool.engine === 'time' || tool.engine === 'cron' || tool.engine === 'color' ? interactive[tool.engine] : null
  const schema = tool.id === 'schema'
  const markdown = tool.id === 'markdown'
  const diff = tool.id === 'textDiff'
  const unified = diff && options.unified
  const compare = tool.id === 'compare' || diff || schema
  const generate = options.mode === 'Generate'
  const hash = tool.id === 'hash'
  const hasFile = !!(data.source || data.digests || data.file)
  const secure = hash || tool.id === 'hmac'
  const form = (generate && tool.id !== 'uuid') || tool.id === 'strength' || ['Wi-Fi','Contact'].includes(options.mode)
  const [reading, setReading] = useState(false)
  const hashing = useRef(false)
  const latest = useRef(data)
  latest.current = data
  const encodeFile = tool.id === 'base64' && options.mode === 'Encode'
  const jsonOutput = ['jwt', 'json', 'compare'].includes(tool.id) || options.mode === 'Parse URL'
  const generation = useRef(0)
  const limit = Interactive ? 256 : 2 * 1024 * 1024
  const clear = { result: undefined, error: undefined, output: '', request: 0 }
  useEffect(() => {
    return () => { generation.current++ }
  }, [data.revision, options.mode])

  // Defer interactive previews while the webview is hidden. An interrupted
  // draft still has its request and can resume when the panel becomes visible.
  const [hidden, setHidden] = useState(document.hidden)
  useEffect(() => {
    if (!Interactive) return
    const sync = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [Interactive])

  // A fresh worker per debounced operation lets us cancel a large parse on edit.
  useEffect(() => {
    if (!request || !tool.modes || reading || (Interactive && hidden)) return
    let worker: Worker | undefined
    let deadline: ReturnType<typeof setTimeout> | undefined
    let cancelled = false
    const timer = setTimeout(() => {
      const fail = (error: string) => {
        if (cancelled) return
        cancelled = true
        worker?.terminate()
        edit({ ...clear, error })
      }
      try {
        const Processor = tool.engine === 'time' ? TimeEngine : tool.engine === 'cron' ? CronEngine :
          tool.engine === 'color' ? ColorEngine : schema ? SchemaEngine : markdown ? MarkdownEngine :
          tool.id === 'sql' ? SqlEngine : tool.engine === 'text' ? TextEngine :
          tool.engine === 'code' ? CodeEngine : tool.engine === 'data' ? DataEngine :
          tool.id === 'mock' ? MockEngine : tool.id === 'strength' ? StrengthEngine : Engine
        worker = new Processor()
        if (!data.source) deadline = setTimeout(() => fail('Execution timed out. Simplify the expression or reduce input.'),
          tool.engine === 'cron' ? 1800 : tool.id === 'regex' ? 1200 : tool.engine === 'text' ? 5000 : 15000)
        worker.onmessage = async ({ data: response }: MessageEvent<Result & { error?: string }>) => {
          if (cancelled) return
          clearTimeout(deadline)
          if (markdown && !response.error) {
            try {
              const { sanitize } = await import('../engine/sanitize')
              if (cancelled) return
              response.output = sanitize(response.output)
            }
            catch { return fail('Unable to sanitize this preview.') }
          }
          if (response.error) edit({ ...clear, error: response.error })
          else edit({ ...clear, output: response.output, result: response })
        }
        worker.onerror = () => fail('Worker failed. Check the input size or reset the workspace.')
        worker.postMessage({ id: tool.id, input, second, options, file: data.file, source: data.source, digests: data.digests })
      } catch { fail('Could not start processing.') }
    }, request < 0 ? (tool.engine === 'color' ? 75 : 230) : 0)
    return () => { cancelled = true; clearTimeout(timer); clearTimeout(deadline); worker?.terminate() }
  }, [request, hidden, reading, input, second, data.options, data.file, data.source, data.digests, data.revision, tool])

  function update(values: Partial<Session>) {
    if (!tool.modes) return edit(values)
    const next = { ...data, ...values }
    const settings = next.options ?? options
    const auto = settings.mode !== 'Generate' && (tool.id !== 'base64' || settings.automatic)
    const ready = ['strength', 'hmac'].includes(tool.id) ? settings.secret :
      tool.id === 'regex' ? next.input || values.options : diff ? next.input || next.second : hash || ['Contact', 'Wi-Fi'].includes(settings.mode) || ((next.file || next.input) && (!compare || next.second))
    // Keep swatches in place during a drag. Old actions stay unavailable
    // until the worker returns the new values.
    const pending = tool.engine === 'color' && ready && result ? { result } : {}
    edit({ ...clear, ...pending, ...values, request: auto && ready ? -1 : 0 })
  }
  function configure(change: Partial<Options>) {
    if (change.format || change.algorithm) change.expected = ''
    if ((change.mode || change.security) && tool.id === 'qr') change.secret = ''
    const next = { ...options, ...change }
    if (change.unified !== undefined) setFull('')
    if (change.table !== undefined || change.imageType) return edit({ options: next })
    if (change.fileType && result?.exports) return edit({ options: next, output: result.exports[next.fileType],
      result: { ...result, status: result.status?.replace(options.fileType, next.fileType) } })
    if (change.asJson !== undefined && result?.ids) {
      edit({ options: next, output: next.asJson ? JSON.stringify(result.ids, null, 2) : result.ids.join('\n') })
    } else if (change.mode && data.file) {
      update({ options: next, input: '', file: undefined, revision: data.revision + 1 })
    } else update({ options: next })
  }
  function changeText(text: string, right: boolean, replace = false) {
    if (reading) setReading(false)
    generation.current++
    update({ ...(right ? { second: text } : { input: text, file: undefined, source: undefined, digests: undefined }),
      revision: data.revision + Number(replace) })
  }
  function cancelReading() {
    generation.current++
    setReading(false)
  }
  useEffect(() => {
    if (!reading) return
    return () => {
      if (hashing.current) void cancelChecksums().catch(() => {})
      hashing.current = false
    }
  }, [reading])
  useEffect(() => { setReading(false) }, [data.revision])

  async function pickHash() {
    const token = ++generation.current
    hashing.current = true
    setReading(true)
    try {
      const selected = await selectChecksums()
      if (token === generation.current && selected) update({ options: latest.current.options, input: selected[0], digests: selected[1], revision: data.revision + 1 })
    } catch { if (token === generation.current) notify('Unable to read file.', true) }
    finally {
      if (token === generation.current) {
        hashing.current = false
        setReading(false)
      }
    }
  }
  async function load(right: boolean, item?: File) {
    const token = ++generation.current
    if (reading) setReading(false)
    try {
      if (item && hash) return update({ input: item.name, source: item, digests: undefined, revision: data.revision + 1 })
      if (item && (item.size > limit || !item.size)) throw new Error()
      if (item && encodeFile) {
        const bytes = new Uint8Array(await item.arrayBuffer())
        if (!bytes.length) throw new Error()
        if (token === generation.current) update({ file: bytes, input: item.name, revision: data.revision + 1 })
        return
      }
      const text = item ? new TextDecoder('utf-8', { fatal: true }).decode(await item.arrayBuffer()) : await paste()
      if (token !== generation.current) return
      if (Interactive && /[\r\n]/.test(text.trim())) throw new Error()
      if (text.length > limit || text.includes('\0')) throw new Error()
      changeText(Interactive ? text.trim() : text.replace(/\r\n?/g, '\n'), right, true)
    } catch {
      notify(Interactive ? 'Use a single UTF-8 value up to 256 characters.' : 'Could not read input. Use a nonempty file up to 2 MiB, UTF-8 for text, or paste with ' + mod + '+V.', true)
    }
  }
  async function save(download: boolean, text = output, filename?: string) {
    try {
      if (result?.svg) {
        if (await saveQR(result.svg, download, options.imageType === 'SVG')) notify(download ? 'Image exported' : 'Image copied')
      } else if (download) {
        const name = filename ?? (result?.extension ? 'output.' + result.extension : result?.rows ? (options.fileType === 'JSON' ? 'output.json' : options.fileType === 'CSV' ? 'output.csv' : 'output.txt') :
          compare ? 'comparison.json' : result?.bytes && !output ? 'decoded.bin' :
          jsonOutput || (generate && options.asJson) ? 'output.json' : 'output.txt')
        if (await exportText(text, name, result?.bytes)) notify('Output exported')
      } else {
        await copy(text)
        notify('Output copied')
      }
    } catch {
      notify(download ? 'Could not export the file.' : 'Clipboard access failed.', true)
    }
  }
  function panel(right: boolean, value: string) {
    const name = schema ? (right ? 'Schema' : 'Document') : unified && right ? 'Unified' : compare ? (right ? 'Revised' : 'Original') : (right ? 'Output' : 'Input')
    const editable = !right || (compare && !unified)
    const Mark = right ? ArrowLeftFromLine : ArrowRightToLine
    const syntax = markdown ? 'Markdown' : (compare && !diff) || tool.id === 'path' || tool.id === 'json' || (right && jsonOutput) ? 'JSON' :
      tool.id === 'script' ? options.script : tool.id === 'styles' ? options.styles :
      tool.id === 'sql' ? options.dialect : tool.id === 'xml' ? 'XML' :
      options.mode.includes(' → ') ? options.mode.split(' → ')[Number(right)] : ''
    const canRun = tool.id === 'regex' || (diff && !!second) || !!input || generate || form || secure
    const oversized = value.length > 250000
    const emptyResult = right && !editable && result && tool.engine === 'text'
    function body() {
      if (Interactive && (!right || result)) return <Suspense fallback={<div className="empty">Loading…</div>}>
        <Interactive id={tool.id} input={input} result={result} right={right} options={options} pending={!!request}
          change={configure} write={(text, patch) => update({ input: text, options: { ...options, ...patch } })}
          copy={text => save(false, text)} navigate={navigate} />
      </Suspense>
      if (right && result?.cases) return <div className="case-list">{result.cases.map(([style, text]) =>
        <div key={style}><div><h3>{style}</h3><code>{text.slice(0, 2000)}{text.length > 2000 && '…'}</code></div>
        <IconButton label={'Copy ' + style} icon={Copy} onClick={() => save(false, text)} /></div>)}</div>
      if (right && markdown && result) return <article className="md-preview" aria-label="Markdown preview"
        dangerouslySetInnerHTML={{ __html: result.output }} />
      if (right && tool.engine === 'text' && result && !value && !compare) return <div className="empty">Empty result</div>
      if (!right && form) return <UtilityFields id={tool.id} o={options} change={configure} />
      if (right && options.table && result?.table) return <Preview result={result} />
      if (right && (result?.svg || result?.rows || result?.details)) return <Preview result={result} />
      if (!right && generate) return <div className="empty">
        <tool.icon /><h3>UUID {options.version}</h3>
        <p>Choose a quantity and generate locally.</p>
        <Button variant="outline" onClick={() => configure({ mode: 'Validate' })}>Validate a UUID</Button>
      </div>
      if (!right && hasFile) return <div className="empty"><Upload /><h3>{input}</h3><p>{data.file ? data.file.length + ' bytes · ' : ''}File input</p></div>
      if (right && result?.ids) return <IdList noun={tool.id === 'uuid' ? 'UUID' : tool.id === 'ulid' ? 'ULID' : 'value'} ids={result.ids} copyOne={id => save(false, id)} />
      if (!editable && !value) return <div className="empty output-empty">
        <div className="paper"><FileOutput /></div>
        <h3>{result?.bytes ? 'Binary file ready' : 'No output yet'}</h3>
        <p>{result?.bytes ? 'Export to save the decoded bytes.' : tool.modes ? tool.description :
          input ? 'Send your input to see it here.' : 'Add some text to the input panel.'}</p>
      </div>
      if (oversized) return <div className="preview">
        <p>Large value · First 8,000 characters shown. Actions use the full value.</p>
        <pre>{value.slice(0, 8000)}</pre>
      </div>
      return <Editor key={editable ? data.revision : 'output'} value={value}
        onLimit={() => notify('Paste exceeds the 2,097,152 character limit. The input was kept.', true)}
        onChange={editable ? text => changeText(text, right) : undefined}
        label={name + ' editor'} marks={unified && right ? result?.unifiedMarks : result?.marks?.[Number(right)]} syntax={syntax}
        wrap={prefs.wrap} numbers={prefs.numbers} plain={!!tool.modes || prefs.plain.includes(tool.id)} />
    }
    return <section aria-label={name} className="panel" hidden={!!full && full !== name}>
      <div className="panel-head">
        <h2><Mark />{name}</h2>
        {editable && !generate && !form && <>
          {reading ? <Button title="Cancel file processing" onClick={cancelReading}><X />Cancel</Button> : <Button title={hash ? 'Hash file contents' : encodeFile ? 'Encode a binary or text file' : 'Import text file'} onClick={() => {
            if (desktop && hash) return void pickHash()
            target.current = right
            file.current?.click()
          }}><Upload />Import</Button>}
          <Button title="Paste" onClick={() => load(right)}><Clipboard />Paste</Button>
        </>}
        {markdown && !right && <IconButton icon={Download} label="Export Markdown" disabled={!input}
          onClick={() => save(true, input, 'output.md')} />}
        {!editable && options.mode.includes(' → ') && <IconButton icon={ArrowLeftFromLine} label="Reverse conversion"
          disabled={!output} onClick={() => update({ options: { ...options, mode: tool.modes!.find(mode => mode !== options.mode)! },
            input: output, revision: data.revision + 1 })} />}
        {!editable && <>
          <Button title="Export" disabled={!value && !result?.bytes && !emptyResult} onClick={() => save(true)}><Download />{markdown ? 'Export HTML' : 'Export'}</Button>
          <Button title="Copy" disabled={!value} onClick={() => save(false)}><Copy />{generate ? 'Copy all' : 'Copy'}</Button>
        </>}
        <i />
        {(!(generate || form) || right) && <IconButton icon={Trash2} label={'Clear ' + name.toLowerCase()} disabled={!value && !result?.bytes && !emptyResult}
          onClick={() => editable ? changeText('', right, true) : edit(clear)} />}
        <IconButton icon={full ? Minimize2 : Maximize2} label={(full ? 'Restore ' : 'Expand ') + name}
          onClick={() => setFull(full ? '' : name)} />
      </div>
      {!right && secure && <UtilityFields id={tool.id} o={options} change={configure} />}
      {body()}
      {schema && right && !!result?.report?.length && <ul className="schema-report" aria-label="Validation errors">
        {result.report.map((line, i) => <li key={i}>{line}</li>)}</ul>}
      <div className="panel-foot">
        {!Interactive && !generate && !form && !hasFile && !result?.svg && !(compare && right) && <Counts value={value} />}
        {!right ? <Button className="ml-auto" variant="primary" disabled={!canRun}
          title={mod + '+Enter'} onClick={run}><span>{generate && result && tool.id !== 'uuid' ? 'Regenerate' : tool.id === 'qr' ? 'Create QR' : Interactive ? tool.action : options.mode}</span><ArrowRight /></Button> :
          compare && !unified ? <div className="ml-auto flex items-center">
            <IconButton icon={Copy} disabled={!output} label={schema ? 'Copy report' : 'Copy comparison'} onClick={() => save(false)} />
            <Button disabled={!output} onClick={() => save(true)}><Download />{schema ? 'Export report' : 'Export comparison'}</Button>
          </div> :
          <span className="ml-auto">Read only</span>}
      </div>
    </section>
  }
  const summary = result?.summary
  return <>
    {tool.modes && !Interactive && <ToolOptions tool={tool} options={options} change={configure}
      loadSchema={text => changeText(text, true, true)} />}
    {data.error ? <div className="feedback invalid" role="alert">{data.error}</div> :
      tool.modes && <div className={result?.status?.includes('Mismatch') || result?.report?.length ? 'feedback invalid' : 'feedback'} role="status" >
        {reading ? 'Reading file…' : request ? <>Processing…<button className="cancel" onClick={() => edit(clear)}>Cancel</button></> : summary ? <>
          <span className="added">{summary.added} added</span><span className="removed">{summary.removed} removed</span>
          <span className="modified">{summary.modified} modified</span>
          {!summary.added && !summary.removed && !summary.modified && 'Identical'}
        </> : result?.status ?? (output ? 'Ready' : 'Waiting for input')}
        {result?.warning && <strong>{result.warning}</strong>}
        {result?.table && options.table && <span>Preview · Up to 100 rows, 30 columns and 500 characters per cell</span>}
        {result?.expires !== undefined && <Expiry seconds={result.expires} />}
      </div>}
    <div ref={container} className={'panels ' + (stacked ? 'stacked ' : '') + (full ? 'full' : '')}
      style={{ '--split': (drag ?? ratio) + '%', '--code-size': prefs.fontSize + 'px' } as CSSProperties}>
    <input ref={file} type="file" hidden accept={hash || encodeFile ? undefined : 'text/*,.md,.txt,.log,.csv,.json,.jwt,.b64,.js,.jsx,.ts,.tsx,.html,.css,.scss,.sql,.xml,.yaml,.yml,.tsv'} onChange={event => {
      const item = event.target.files?.[0]
      event.target.value = ''
      if (item) load(target.current, item)
    }} />
    {panel(false, input)}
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
    {panel(true, compare && !unified ? second : output)}
    </div>
  </>
}
