import { initial } from './engine/options'
import { lazy, Suspense, useEffectEvent, useMemo, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  House, ArrowRight, ChevronRight, Clock3, Columns2, Command, Keyboard, PanelLeft, RotateCcw,
  Rows2, Search, Settings2, Settings as Cog, ShieldCheck, ChevronDown, SquareTerminal,
  Star, Terminal, X, type LucideIcon,
} from 'lucide-react'
import { grouped, findTool, search, tools, type Entry } from './registry'
import { defaults, desktop, diagnose, mod, readPreferences, savePreferences, setGlobal, type Preferences } from './platform'
import { emptySession, leaveSession, type Session } from './session'
import { WorkspaceBoundary } from './components/WorkspaceBoundary'
import { Palette, type Command as Action } from './components/Palette'
import { EditorOptions, Settings, themes } from './components/Settings'
import { IconButton, Modal, Notice } from './components/ui/common'
import { Button } from './components/ui/button'

import {allowed, licenseLabel, useLicense} from './license'

const LicensePanel=lazy(()=>import('./components/LicensePanel'))
const Expired=lazy(()=>import('./components/Expired'))
const CryptoWorkspace = lazy(() => import('./components/CryptoWorkspace'))
const Workspace = lazy(() => import('./components/Workspace').then(m => ({ default: m.Workspace })))

type Popup = 'license' | 'palette' | 'shortcuts' | 'options' | 'reset' | null
const primary = 'editor'
function toggleId(ids: string[], id: string) {
  return ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id]
}

function useMedia(query: string) {
  const [matches, set] = useState(() => window.matchMedia?.(query).matches ?? false)
  useEffect(() => {
    const media = window.matchMedia?.(query)
    const update = () => set(media.matches)
    media?.addEventListener('change', update)
    return () => media?.removeEventListener('change', update)
  }, [query])
  return matches
}

export function App() {
  const {license,apply,refresh}=useLicense()
  const [openCrypto,keepCrypto]=useState('')
  const [prefs, set] = useState(defaults)
  const writable = useRef(true)
  const savedPrefs = useRef(defaults)
  const [loaded, setLoaded] = useState(false)
  const [page, setPage] = useState('home')
  const [data, setData] = useState<Record<string, Session>>({})
  const [popup, show] = useState<Popup>(null)
  const [query, setQuery] = useState('')
  const [notice, setNotice] = useState<{ message: string; error: boolean }>()
  const [busy, setBusy] = useState(false)
  const [full, setFull] = useState('')
  const [drawer, setDrawer] = useState(false)
  const searchBox = useRef<HTMLInputElement>(null)
  const compact = useMedia('(max-width: 920px)')
  const light = useMedia('(prefers-color-scheme: light)')
  const slim = compact ? !drawer : prefs.collapsed
  const narrow = useMedia('(max-width: 780px)')
  const active = findTool(page)
  const blocked=!!license && (active ? !allowed(license,page) : page==='home' && !license.tools.length)
  // Keep an already mounted private form available for explicit export until
  // navigation. New native operations always pass the independent Rust gate.
  const recovery=blocked && !(active?.engine==='crypto' && openCrypto===page)
  // The two cron views share the same draft and computed schedule.
  const sessionKey = active?.engine === 'cron' ? 'cron' : page
  const session = data[sessionKey] ?? emptySession
  const favorite = prefs.favorites.includes(page)
  const theme = themes.find(item => item.name === prefs.theme)!
  const update = (values: Partial<Preferences>) => set(prev => ({ ...prev, ...values }))
  const notify = (message: string, error = false) => setNotice({ message, error })

  useEffect(() => {
    let current = true
    readPreferences().catch(() => {
      writable.current = false
      diagnose('PreferencesRead')
      notify('Preferences unavailable. Using temporary settings to protect the original file.', true)
      return defaults
    }).then(saved => {
      if (!current) return
      setData({ [primary]: { ...emptySession, input: saved.sampleDismissed ? '' : findTool(primary)?.sample ?? '' } })
      savedPrefs.current = saved
      set(saved)
      setLoaded(true)
      if (desktop && saved.global) {
        setBusy(true)
        setGlobal(true, () => show('palette')).catch(() => {
          update({ global: false })
          notify('Global shortcut unavailable. Choose another app shortcut to free it.', true)
        }).finally(() => setBusy(false))
      }
    })
    return () => { current = false }
  }, [])
  useEffect(() => {
    if (!loaded || !writable.current || prefs === savedPrefs.current) return
    savedPrefs.current = prefs
    savePreferences(prefs).catch(() => {
      diagnose('PreferencesWrite')
      notify('Preferences could not be saved. Check disk space and write access.', true)
    })
  }, [loaded, prefs])
  useEffect(() => {
    document.documentElement.dataset.theme = prefs.theme === 'system' ? (light ? 'light' : 'dark') : prefs.theme
  }, [prefs.theme, light])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(undefined), notice.error ? 5000 : 2200)
    return () => clearTimeout(timer)
  }, [notice])

  function edit(change: Partial<Session>) {
    setData(prev => ({ ...prev, [sessionKey]: { ...(prev[sessionKey] ?? emptySession), ...change } }))
    if (page === primary && change.input !== undefined && !prefs.sampleDismissed) update({ sampleDismissed: true })
  }
  useEffect(() => {
    if (!query) document.querySelector('nav [aria-current]')?.scrollIntoView({ block: 'nearest' })
  }, [page, query, slim])

  function navigate(id: string) {
    setFull('')
    setNotice(undefined)
    if (page !== id && active) setData(prev => {
      if (active.engine !== 'crypto' && !(page === 'qr' && session.options?.secret) && !['hmac','strength','jwt','password','random','hash'].includes(page)) return leaveSession(prev, sessionKey)
      const next = { ...prev }
      delete next[sessionKey]
      return next
    })
    if(page!==id) keepCrypto(license && allowed(license,id) && findTool(id)?.engine==='crypto' ? id : '')
    setPage(id)
    setDrawer(false)
    setQuery('')
    if (findTool(id) && prefs.recent[0] !== id) update({ recent: [id, ...prefs.recent.filter(item => item !== id)].slice(0, 8) })
  }
  function run() {
    if (!active || blocked) return
    setFull('')
    if (active.engine === 'crypto') return document.querySelector<HTMLButtonElement>('[data-crypto-run]')?.click()
    if (!active.run) { edit({ request: Math.max(0, session.request) + 1 }); return }
    if (!session.input) return
    try { edit({ output: active.run(session.input) }) }
    catch (error) { notify(error instanceof Error ? error.message : 'Invalid input.', true) }
  }
  function pin() {
    update({ favorites: toggleId(prefs.favorites, page) })
    notify(favorite ? 'Removed from favorites' : 'Added to favorites')
  }
  function collapse() {
    if (compact) setDrawer(!drawer)
    else update({ collapsed: !prefs.collapsed })
  }
  function focusSearch() {
    if (compact) setDrawer(true)
    else update({ collapsed: false })
    requestAnimationFrame(() => { searchBox.current?.focus(); searchBox.current?.select() })
  }
  function cycleTheme() {
    update({ theme: themes[(themes.indexOf(theme) + 1) % themes.length].name })
  }
  async function toggleGlobal() {
    setBusy(true)
    try {
      await setGlobal(!prefs.global, () => show('palette'))
      update({ global: !prefs.global })
    } catch { notify('Could not change global shortcut. Check for a shortcut conflict.', true) }
    finally { setBusy(false) }
  }
  const actions: Action[] = [
    { title: 'Home', keys: '1', icon: House, run: () => navigate('home') },
    { title: 'Search tools', keys: 'P', icon: Search, run: focusSearch },
    { title: 'Toggle sidebar', keys: 'B', icon: PanelLeft, run: collapse },
    { title: 'Settings', keys: ',', icon: Cog, run: () => navigate('settings') },
    { title: 'Favorites', keys: '', icon: Star, run: () => navigate('favorites') },
    { title: 'Recent tools', keys: '', icon: Clock3, run: () => navigate('recent') },
    { title: 'Switch theme', keys: '', icon: theme.icon, run: cycleTheme },
    { title: 'License & Subscription', keys: '', icon: ShieldCheck, run: () => show('license') },
    { title: 'Keyboard shortcuts', keys: '/', icon: Keyboard, run: () => show('shortcuts') },
    ...(active && !blocked ? [
      { title: active.engine === 'crypto' ? 'Run current operation' : active.engine === 'cron' ? active.action : session.options?.mode ?? active.action, keys: 'Enter', icon: ArrowRight, run },
      { title: favorite ? 'Remove from favorites' : 'Add to favorites', keys: 'D', icon: Star, run: pin },
      { title: 'Reset workspace', keys: '', icon: RotateCcw, run: () => show('reset') },
    ] : []),
  ].map(action => ({ ...action, keys: action.keys && mod + '+' + action.keys }))

  const shortcut = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === 'Escape' && !popup) { setDrawer(false); setFull('') }
    if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey || !(event.metaKey || event.ctrlKey)) return
    if (document.querySelector('[role=dialog]') && !popup) return
    if (event.key.toLowerCase() === 'k') {
      event.preventDefault()
      show(popup === 'palette' ? null : 'palette')
    } else if (!popup) {
      const action = actions.find(item => item.keys.toLowerCase() === (mod + '+' + event.key).toLowerCase())
      if (action) { event.preventDefault(); action.run() }
    }
  })
  useEffect(() => {
    const handle = (event: KeyboardEvent) => shortcut(event)
    window.addEventListener('keydown', handle, true)
    return () => window.removeEventListener('keydown', handle, true)
  }, [])

  function row(id: string, title: string, Icon: LucideIcon) {
    return <button key={id} className="row" title={title}
      aria-label={title} aria-current={page === id ? 'page' : undefined} onClick={() => navigate(id)}>
      <Icon /><span>{title}</span>
    </button>
  }
  function entry(item: Entry) { return row(item.id, item.title, item.icon) }
  const matches = useMemo(() => search(query), [query])
  const navigation = useMemo(() => (
      <nav aria-label="Tools" onKeyDown={event => {
        if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return
        event.preventDefault()
        const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:enabled')]
        const index = buttons.indexOf(event.target as HTMLButtonElement)
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 :
          index + (event.key === 'ArrowUp' ? -1 : 1)
        if (next < 0 && searchBox.current) searchBox.current.focus()
        else buttons.at(next % buttons.length)?.focus()
      }}>
        {query && !slim ? <><h3>Search results</h3>{matches.map(entry)}
          {!matches.length && <p role="status">No tools found. Try a name or keyword.</p>}</> : <>
          {row('home', 'Home', House)}
          {row('favorites', 'Favorites', Star)}
          {row('recent', 'Recent', Clock3)}
          {grouped.map(({ category, items }) => <div key={category}>
            <h3>{category}</h3>{items.map(entry)}
          </div>)}
        </>}
      </nav>
  ), [page, query, slim, matches])
  if (!loaded || !license) return null
  const title = active?.title ?? ({ home: 'Home', favorites: 'Favorites', recent: 'Recent', settings: 'Settings' }[page])
  const close = () => show(null)
  const ids = page === 'favorites' ? prefs.favorites : prefs.recent
  let modal: ReactNode
  if (popup === 'license') modal = <Suspense fallback={<div className="notice" role="status">Opening license details…</div>}>
    <LicensePanel license={license} initial="overview" apply={apply} refresh={refresh} close={close} />
  </Suspense>
  if (popup === 'palette') modal = <Palette commands={actions} open={navigate} close={close} />
  if (popup === 'options') modal = <Modal title="Workspace settings" close={close}>
    <EditorOptions prefs={prefs} update={update} />
  </Modal>
  if (popup === 'shortcuts') modal = <Modal title="Keyboard shortcuts" close={close}>
    <div className="setting">Command palette<kbd>{mod}+K</kbd></div>
    {actions.filter(action => action.keys).map(action => <div className="setting" key={action.title}>
      {action.title}<kbd>{action.keys}</kbd></div>)}
    {prefs.global && <div className="setting">Global palette<kbd>{mod}+Shift+K</kbd></div>}
  </Modal>
  if (popup === 'reset') modal = <Modal title="Reset workspace?" close={close}>
    <p>This clears both panels and restores the default layout.</p>
    <div className="flex justify-end gap-2 mt-5"><Button onClick={close}>Cancel</Button>
      <Button variant="primary" onClick={() => {
        setFull('')
        edit({ ...emptySession, revision: session.revision + 1 })
        update({ ratio: 50, stacked: false })
        close()
      }}>Reset workspace</Button></div>
  </Modal>
  return <div className={'shell' + (slim ? ' slim' : '')}>
    {compact && drawer && <button className="backdrop" aria-label="Dismiss sidebar" onClick={() => setDrawer(false)} />}
    <aside>
      <div className="brand"><span className="logo"><Terminal /></span><strong>DevToolbox</strong></div>
      {slim ? <IconButton label="Search tools" icon={Search} onClick={focusSearch} /> :
        <div className="search"><Search /><input ref={searchBox} placeholder="Search tools…" aria-label="Search tools"
          maxLength={120} value={query} onChange={event => setQuery(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Escape') setQuery('')
            if (event.key === 'ArrowDown') {
              event.preventDefault()
              document.querySelector<HTMLButtonElement>('nav button:enabled')?.focus()
            }
            if (!event.nativeEvent.isComposing && event.key === 'Enter' && query.trim() && matches[0]) navigate(matches[0].id)
          }} />
          {query ? <IconButton label="Clear search" icon={X} onClick={() => setQuery('')} /> : <kbd>{mod} P</kbd>}
        </div>}
      {navigation}
      <div className="bottom">{row('settings', 'Settings', Cog)}</div>
    </aside>
    <main>
      <header>
        <IconButton icon={PanelLeft} label="Toggle sidebar" onClick={collapse} />
        <i />
        <h1>{title}</h1>
        {active && <IconButton icon={Star} label={favorite ? 'Remove from favorites' : 'Add to favorites'} active={favorite} onClick={pin} />}
        <div className="grow" />
        <Button className="commands" variant="outline" onClick={() => show('palette')} aria-label="Command palette">
          <Command /><span>Commands</span><kbd>{mod} K</kbd>
        </Button>
        <IconButton icon={theme.icon} label={'Switch theme · ' + prefs.theme} onClick={cycleTheme} />
      </header>
      {recovery ? <Suspense fallback={<div className="empty">Opening recovery…</div>}>
        <Expired license={license} sessions={data} manage={()=>show('license')} notify={notify}/>
      </Suspense> : active ? <>
        {blocked && <div className="license-warning">Access ended. Save your results before leaving this tool.</div>}
        <div className="toolbar">
          <div className="layout">
            <IconButton label="Side by side" icon={Columns2} active={!prefs.stacked && !narrow} disabled={narrow}
              onClick={() => update({ stacked: false })} />
            <IconButton label="Stacked" icon={Rows2} active={prefs.stacked || narrow}
              onClick={() => update({ stacked: true })} />
          </div>
          <i />
          {active.modes ? <Button title="Load example input" onClick={() => {
            setFull('')
            edit({ ...emptySession, input: page === 'strength' ? '' : active.sample ?? '', second: active.second ?? '', revision: session.revision + 1, request: 1,
              options: ['uuid','ulid'].includes(page) ? { ...initial, mode: 'Validate' } :
                { ...initial, mode: active.action, secret: page === 'strength' ? 'password123' : page === 'hmac' ? 'key' : '',
                  quantity: ['password','random','mock'].includes(page) ? '5' : '1' } })
          }}>Load sample</Button> : <label className="syntax">
            <select aria-label="Syntax highlighting" value={prefs.plain.includes(page) ? 'plain' : 'markdown'}
              onChange={() => update({ plain: toggleId(prefs.plain, page) })}>
              <option value="markdown">Markdown</option><option value="plain">Plain text</option>
            </select><ChevronDown />
          </label>}
          <div className="grow" />
          <Button onClick={() => show('reset')}><RotateCcw />Reset</Button>
          <IconButton label="Workspace settings" icon={Settings2} onClick={() => show('options')} />
        </div>
        <WorkspaceBoundary key={page}>
        <Suspense fallback={<div className="empty" role="status">Opening workspace…</div>}>
        {active.engine === 'crypto' ? <CryptoWorkspace key={page + session.revision} tool={active}
          sample={!!session.request} notify={notify} prefs={prefs} setPrefs={update} narrow={narrow} full={full} setFull={setFull} /> :
        <Workspace key={page} tool={active} prefs={prefs} setPrefs={update} data={session}
          navigate={navigate} edit={edit} notify={notify} run={run} narrow={narrow} full={full} setFull={setFull} />}
        </Suspense>
        </WorkspaceBoundary>
      </> : <div className="page">
        {page === 'home' ? <div className="home">
          <h2>Developer tools <span className="catalog-count">{tools.length - 1}</span></h2>
          <div className="tool-grid">{tools.filter(tool => tool.modes).map(tool =>
            <button className={'tile ' + tool.id} key={tool.id} onClick={() => navigate(tool.id)}>
              <tool.icon /><strong>{tool.title}</strong><ArrowRight /><p>{tool.description}</p>
            </button>)}</div>
          <h2>Workspace</h2>
          {tools.filter(tool => !tool.modes).map(entry)}
        </div> : page === 'settings' ? <Settings license={license} manage={()=>show('license')} prefs={prefs} update={update} toggleGlobal={toggleGlobal} busy={busy} /> :
          <div className="collection">{ids.map(id => {
            const tool = findTool(id)
            return tool && <button className="row" key={id} onClick={() => navigate(id)}>
              <tool.icon />{tool.title}<ChevronRight className="ml-auto" /></button>
          })}
          {!ids.length && <div className="empty"><SquareTerminal /><h3>{page === 'favorites' ? 'No favorites yet' : 'No recent tools'}</h3>
            <p>{page === 'favorites' ? 'Star a workspace to keep it here.' : 'Tools you open will appear here.'}</p>
            <Button variant="outline" onClick={() => navigate(primary)}>Open workspace</Button>
          </div>}
          </div>}
      </div>}
      <footer><span><ShieldCheck />Offline</span><i />Local only<div className="grow" />
        <Button className={license.state==='trial' && license.days<=3 || !license.tools.length?'license-warning':''}
          title="License & Subscription" onClick={()=>show('license')}>{licenseLabel(license)}</Button><i />
        <Button onClick={() => show('shortcuts')}><Keyboard />Shortcuts</Button>
      </footer>
    </main>
    {modal}
    {notice && <Notice {...notice} />}
  </div>
}
