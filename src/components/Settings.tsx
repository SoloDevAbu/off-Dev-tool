import {licenseLabel,type License} from '../license'
import { ChevronRight, KeyRound, Monitor, Moon, Sun } from 'lucide-react'
import { desktop, mod, type Preferences } from '../platform'
import { Toggle } from './ui/common'

export const themes = [
  { name: 'dark', icon: Moon }, { name: 'light', icon: Sun }, { name: 'system', icon: Monitor },
]
export function EditorOptions({ prefs, update }: {
  prefs: Preferences; update: (change: Partial<Preferences>) => void
}) {
  return <>
    <label className="setting">Font size<select value={prefs.fontSize} onChange={e => update({ fontSize: +e.target.value })}>
      {[12, 13, 14, 15, 16, 18].map(size => <option key={size} value={size}>{size} px</option>)}
    </select></label>
    <Toggle label="Wrap long lines" checked={prefs.wrap} change={() => update({ wrap: !prefs.wrap })} />
    <Toggle label="Line numbers" checked={prefs.numbers} change={() => update({ numbers: !prefs.numbers })} />
  </>
}

export function Settings({ prefs, update, toggleGlobal, busy,license,manage }: {
  license:License; manage:()=>void; prefs: Preferences; update: (change: Partial<Preferences>) => void; toggleGlobal: () => void; busy: boolean
}) {
  return <div className="settings">
    <h2>Appearance</h2>
    <div className="themes">
      {themes.map(({ name, icon: Icon }) =>
        <button key={name} aria-pressed={prefs.theme === name} onClick={() => update({ theme: name })}>
          <Icon />{name}
        </button>)}
    </div>
    <h2>License &amp; Subscription</h2>
    <button className="license-row" onClick={manage}>
      <KeyRound/><strong>{licenseLabel(license)}</strong><span>Manage license</span><ChevronRight/>
    </button>
    <h2>Editor</h2>
    <EditorOptions prefs={prefs} update={update} />
    <h2>Shortcuts</h2>
    <Toggle id="global-shortcut" label={'Global command palette · ' + mod + '+Shift+K'} checked={prefs.global}
      disabled={!desktop || busy} change={toggleGlobal} />
    {!desktop && <p>Global shortcuts are available in the desktop app.</p>}
    <h2>Privacy</h2>
    <p>Preferences, favorites and recent tool names stay on this device. Editor text is discarded when you close the app.</p>
    {desktop && <p>Local diagnostics record times and error categories only, up to 32 KiB. No reports are sent.</p>}
    <button disabled={!prefs.recent.length} className="text-link" onClick={() => update({ recent: [] })}>Clear recent tools</button>
  </div>
}
