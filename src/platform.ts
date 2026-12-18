import { invoke, isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { register, unregister } from '@tauri-apps/plugin-global-shortcut'
import { readText, writeText, writeImage } from '@tauri-apps/plugin-clipboard-manager'
import { findTool } from './registry'

export const desktop = isTauri()
export const mod = /Mac/.test(navigator.platform) ? '⌘' : 'Ctrl'
export const defaults = {
  theme: 'dark', collapsed: false, stacked: false, ratio: 50,
  favorites: [] as string[], recent: [] as string[],
  fontSize: 14, wrap: true, numbers: true, global: false,
  plain: [] as string[], sampleDismissed: false,
}
export type Preferences = typeof defaults
const key = 'toolbox.preferences'
type EventCode = 'PreferencesRead' | 'PreferencesWrite' | 'Import' | 'Export' | 'Clipboard' | 'Worker' | 'Render'
const last = new Map<EventCode, number>()
export function diagnose(event: EventCode) {
  if (!desktop || performance.now() - (last.get(event) ?? -Infinity) < 30_000) return
  last.set(event, performance.now())
  void invoke('diagnostic', { event }).catch(() => {})
}

function normalize(raw: unknown): Preferences {
  const prefs = { ...defaults }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return prefs
  for (const [name, value] of Object.entries(defaults)) {
    const saved = (raw as Record<string, unknown>)[name]
    if (Array.isArray(value)) {
      if (Array.isArray(saved)) {
        const ids = new Set(saved.filter(id => typeof id === 'string' && findTool(id)))
        Object.assign(prefs, { [name]: name === 'recent' ? [...ids].slice(0,8) : [...ids] })
      }
    } else if (typeof saved === typeof value) Object.assign(prefs, { [name]: saved })
  }
  if (!['dark', 'light', 'system'].includes(prefs.theme)) prefs.theme = defaults.theme
  if (![12, 13, 14, 15, 16, 18].includes(prefs.fontSize)) prefs.fontSize = 14
  prefs.ratio = Number.isFinite(prefs.ratio) ? Math.min(75, Math.max(25, Math.round(prefs.ratio))) : defaults.ratio
  return prefs
}
export async function readPreferences(): Promise<Preferences> {
  if (desktop) return normalize(await invoke('load_preferences'))
  const value = localStorage.getItem(key)
  if (value && value.length > 65536) throw new Error('Preferences too large')
  return normalize(value && JSON.parse(value))
}

// Serialize commits and skip superseded snapshots while the disk is busy.
let pending = Promise.resolve()
let latest = 0
export function savePreferences(input: Preferences) {
  const revision = ++latest
  pending = pending.catch(() => {}).then(async () => {
    if (revision !== latest) return
    const prefs = normalize(input)
    if (desktop) await invoke('save_preferences', { prefs })
    else localStorage.setItem(key, JSON.stringify(prefs))
  })
  return pending
}

export const paste = () => desktop ? readText() : navigator.clipboard.readText()
export const copy = (text: string) => desktop ? writeText(text) : navigator.clipboard.writeText(text)
export async function exportText(text: string, filename = 'output.txt', bytes?: Uint8Array) {
  if (desktop) return invoke<boolean>('export_text', bytes ?? new TextEncoder().encode(text), {
    headers: { 'x-export-name': filename },
  })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([bytes ? new Uint8Array(bytes) : text], { type: bytes ? 'application/octet-stream' : 'text/plain' }))
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  return true
}

const shortcut = 'CommandOrControl+Shift+K'
export async function setGlobal(active: boolean, show: () => void) {
  if (!active) return unregister(shortcut)
  await register(shortcut, async event => {
    if (event.state !== 'Pressed') return
    const win = getCurrentWindow()
    await win.show()
    await win.unminimize()
    await win.setFocus()
    show()
  })
}

export const blake3Text = (input: string) => invoke<string>('blake3_text', { input })
export const cancelChecksums = () => invoke<void>('cancel_hash')
export const selectChecksums = () => invoke<[string, string[]] | null>('hash_file')

export async function saveQR(svg: string, download: boolean, asSvg: boolean) {
  if (download && asSvg) return exportText(svg, 'qr.svg')
  const image = new Image()
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  canvas.getContext('2d')!.drawImage(image, 0, 0)
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(value => value ? resolve(value) : reject(), 'image/png'))
  if (!download && !desktop) await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
  else {
    const bytes = new Uint8Array(await blob.arrayBuffer())
    if (download) return exportText('', 'qr.png', bytes)
    await writeImage(bytes)
  }
  return true
}
