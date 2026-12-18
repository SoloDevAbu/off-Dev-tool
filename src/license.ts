import { useCallback, useEffect, useRef, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { desktop } from './platform'
import rules from '../licensing.json'

export interface License {
  state:
    'trial' | 'active' | 'expired' | 'invalid' | 'clock' | 'damaged' | 'unavailable' | 'released' | 'revoked'
  mode: string
  trialEnd: number
  days: number
  device: string
  plan: 'subscription' | 'lifetime' | null
  tail: string | null
  limit: number
  tools: string[]
  until: number | null
}
const unavailable: License = {
  state: 'unavailable',
  mode: '',
  trialEnd: 0,
  days: 0,
  device: '',
  plan: null,
  tail: null,
  limit: rules.deviceLimit,
  tools: [],
  until: null,
}
export function licenseLabel(value: License) {
  switch (value.state) {
    case 'active':
      return value.plan === 'lifetime' ? 'Lifetime license' : 'Subscription active'
    case 'trial':
      return 'Trial · ' + value.days + (value.days === 1 ? ' day left' : ' days left')
    case 'clock':
      return 'Check system clock'
    case 'expired':
      return value.plan ? 'Subscription expired' : 'Trial expired'
    case 'invalid':
    case 'damaged':
      return 'License needs attention'
    case 'released':
      return 'Device deactivated'
    case 'revoked':
      return 'License revoked'
    default:
      return 'License unavailable'
  }
}
export const allowed = (value: License, id: string) => value.tools.includes('*') || value.tools.includes(id)

const day = 86400
async function read(): Promise<License> {
  // Preview is for layout and frontend regression only. It has no issuer,
  // activation storage, or way to authorize a native command.
  if (!desktop)
    return {
      ...unavailable,
      mode: 'preview',
      state: 'trial',
      tools: ['*'],
      trialEnd: Math.floor(Date.now() / 1000) + rules.trialDays * day,
      days: rules.trialDays,
    }
  try {
    return await invoke<License>('license_status')
  } catch (error) {
    return String(error).includes('damaged') ? { ...unavailable, state: 'damaged' } : unavailable
  }
}
export function useLicense() {
  const [license, setLicense] = useState<License>()
  const sequence = useRef(0)
  const refresh = useCallback(async () => {
    const current = ++sequence.current
    const result = await read()
    if (current === sequence.current) setLicense(result)
  }, [])
  useEffect(() => {
    void refresh()
    if (!desktop) return
    window.addEventListener('focus', refresh)
    return () => {
      sequence.current++
      window.removeEventListener('focus', refresh)
    }
  }, [refresh])
  useEffect(() => {
    if (!desktop || !license) return
    const end =
      license.state === 'trial' ? license.trialEnd : license.state === 'active' ? license.until : null
    if (!end) return
    // Only wake on an actual change to the visible countdown or expiry.
    const deadline = license.state === 'trial' ? end - (license.days - 1) * day : end
    const timer = setTimeout(refresh, Math.min(2147483647, Math.max(250, deadline * 1000 - Date.now() + 100)))
    return () => clearTimeout(timer)
  }, [license, refresh])
  async function apply(code?: string) {
    if (!desktop) throw new Error('Activation requires the desktop app.')
    const result = await invoke<License>(
      code === undefined ? 'license_repair' : 'license_import',
      code === undefined ? {} : { code },
    )
    sequence.current++
    setLicense(result)
    if (result.state === 'released' || result.state === 'revoked') await refresh()
    return result
  }
  return { license, apply, refresh }
}
