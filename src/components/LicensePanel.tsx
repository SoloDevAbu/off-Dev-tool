import { useRef, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { ArrowLeft, Check, Copy, ExternalLink, FileUp, KeyRound, Monitor, ShieldCheck } from 'lucide-react'
import { licenseLabel, type License } from '../license'
import { copy } from '../platform'
import { Button } from './ui/button'
import { Modal } from './ui/common'
import './license.css'

type View = 'overview' | 'activate' | 'purchase' | 'restore' | 'release'
const headings: Record<View, string> = {
  overview: 'License & Subscription',
  activate: 'Activate license',
  purchase: 'Purchase license',
  restore: 'Restore license',
  release: 'Deactivate device',
}
const date = (time: number) => new Date(time * 1000).toLocaleDateString(undefined, { dateStyle: 'medium' })
interface Props {
  license: License
  initial: View
  close: () => void
  apply: (code?: string) => Promise<License>
  refresh: () => Promise<void>
}
export default function LicensePanel({ license: l, initial, close, apply, refresh }: Props) {
  const [view, setView] = useState<View>(initial)
  const [failure, fail] = useState('')
  const [message, tell] = useState('')
  const [busy, setBusy] = useState(false)
  const code = useRef<HTMLInputElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const preview = l.mode === 'preview'
  const demo = l.mode === 'development'
  const online = async (purchase: boolean) => {
    if (preview) throw Error('Open the desktop app to manage a license.')
    await invoke('license_portal', { purchase })
    tell('Continue in your browser. If the service is unavailable, try later or use a signed file.')
  }
  function go(next: View) {
    setView(next)
    fail('')
    tell('')
  }
  async function attempt(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    fail('')
    tell('')
    try {
      await action()
    } catch (error) {
      // Only fixed messages from our own operations are shown.
      fail(
        typeof error === 'string'
          ? error
          : error instanceof Error && !(error instanceof DOMException)
            ? error.message
            : 'Could not complete the request. Check access and try again.',
      )
    } finally {
      setBusy(false)
    }
  }
  async function importCode(value: string) {
    if (code.current) code.current.value = ''
    if (!value.trim().startsWith('v1.'))
      throw Error('Use the signed response from the portal. Keep your purchase key in the browser.')
    const updated = await apply(value.trim())
    go('overview')
    tell(updated.state === 'active' ? 'License verified. You can work offline.' : licenseLabel(updated))
  }
  const overview = view === 'overview'
  return (
    <Modal title={headings[view]} close={close}>
      <div className="licensing">
        {!overview && (
          <button className="back-license" onClick={() => go('overview')}>
            <ArrowLeft />
            License details
          </button>
        )}
        {l.mode !== 'production' && l.mode && (
          <div className="license-note">
            {preview
              ? 'Browser preview · Activation requires the desktop app.'
              : demo
                ? 'Local mock · Test licenses only. No real payments.'
                : 'Sandbox · Test licenses only'}
          </div>
        )}
        {overview ? (
          <>
            <div className="license-state">
              <ShieldCheck />
              <div>
                <strong>{licenseLabel(l)}</strong>
                <small>
                  {l.tools.includes('*')
                    ? 'All tools available offline'
                    : l.tools.length
                      ? l.tools.length + (l.tools.length === 1 ? ' tool included' : ' tools included')
                      : 'Existing drafts can still be exported.'}
                </small>
              </div>
            </div>
            <dl>
              <dt>License type</dt>
              <dd>
                {l.plan === 'lifetime'
                  ? 'Lifetime'
                  : l.plan === 'subscription'
                    ? 'Subscription'
                    : l.trialEnd
                      ? 'Free trial'
                      : '—'}
              </dd>
              {!!l.trialEnd && (
                <>
                  <dt>Trial ends</dt>
                  <dd>{date(l.trialEnd)}</dd>
                </>
              )}
              {!!l.until && (
                <>
                  <dt>Subscription ends</dt>
                  <dd>{date(l.until)}</dd>
                </>
              )}
              <dt>Device limit</dt>
              <dd>{l.limit}</dd>
              <dt>License key</dt>
              <dd>{l.tail ? '•••• •••• ' + l.tail : '—'}</dd>
            </dl>
            {l.state === 'clock' && <p>Correct your system date and time, then check again.</p>}
            {l.state === 'damaged' && (
              <>
                <p>
                  Back up the damaged activation record and create a new installation ID. Restore your
                  purchase afterward. This does not restart the trial.
                </p>
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    attempt(async () => {
                      await apply()
                      tell('New installation ID created. Restore your license.')
                    })
                  }
                >
                  Recover damaged record
                </Button>
              </>
            )}
            {['clock', 'unavailable', 'damaged'].includes(l.state) && (
              <Button variant="outline" disabled={busy} onClick={() => attempt(refresh)}>
                Check again
              </Button>
            )}
            {!preview && l.device && (
              <div className="license-buttons">
                <Button variant="primary" onClick={() => go('activate')}>
                  <KeyRound />
                  Activate license
                </Button>
                <Button variant="outline" onClick={() => go('restore')}>
                  Restore license
                </Button>
                <Button variant="outline" onClick={() => go('purchase')}>
                  Purchase license
                </Button>
                {l.plan && (
                  <Button variant="outline" onClick={() => go('release')}>
                    Deactivate device
                  </Button>
                )}
              </div>
            )}
          </>
        ) : view === 'purchase' ? (
          <>
            <div className="license-state">
              <KeyRound />
              <div>
                <strong>Lifetime access</strong>
                <small>One purchase · Up to {l.limit} devices</small>
              </div>
            </div>
            <p>Use every included tool offline. No recurring checks or automatic renewals.</p>
            <p>
              {demo
                ? 'Start the local mock service to simulate checkout.'
                : 'Review terms and pricing at hosted checkout.'}{' '}
              Save your purchase key, then obtain the signed response for this device.
            </p>
            <Button variant="primary" disabled={busy} onClick={() => attempt(() => online(true))}>
              Open hosted checkout
              <ExternalLink />
            </Button>
            <Button onClick={() => go('activate')}>I have a signed license</Button>
          </>
        ) : (
          <>
            <p>
              {view === 'release'
                ? 'Release this ID in the portal, then import the signed receipt here to remove access. You can activate another installation with the same purchase key.'
                : view === 'restore'
                  ? 'Use your original purchase key in the portal to reissue a response. Release an old installation first if all seats are in use.'
                  : 'Copy this ID to the portal on any connected device. Enter your purchase key there to get a signed response.'}
            </p>
            <div className="device">
              <Monitor />
              <code>{l.device}</code>
              <Button
                aria-label="Copy installation ID"
                title="Copy installation ID"
                onClick={() =>
                  attempt(async () => {
                    await copy(l.device)
                    tell('Installation ID copied.')
                  })
                }
              >
                <Copy />
              </Button>
            </div>
            <Button variant="outline" disabled={busy} onClick={() => attempt(() => online(false))}>
              Open license portal
              <ExternalLink />
            </Button>
            <div className="signed-input">
              <label htmlFor="signed-code">Signed response</label>
              <input
                id="signed-code"
                type="password"
                autoComplete="off"
                spellCheck={false}
                ref={code}
                maxLength={8192}
                placeholder="Paste signed code"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void attempt(() => importCode(code.current!.value))
                }}
              />
              <div className="license-buttons">
                <Button
                  variant="primary"
                  disabled={busy}
                  onClick={() => attempt(() => importCode(code.current!.value))}
                >
                  <Check />
                  Apply code
                </Button>
                <Button variant="outline" disabled={busy} onClick={() => file.current?.click()}>
                  <FileUp />
                  Import signed file
                </Button>
              </div>
              <input
                type="file"
                hidden
                ref={file}
                accept=".license,.txt"
                aria-label="Signed license file"
                onChange={(event) => {
                  const picked = event.target.files?.[0]
                  event.target.value = ''
                  if (picked)
                    void attempt(async () => {
                      if (picked.size > 8192) throw Error('Choose a license file under 8 KiB.')
                      await importCode(await picked.text())
                    })
                }}
              />
            </div>
            <small>Verification happens on this device. Tool data stays private.</small>
          </>
        )}
        {failure && (
          <div className="license-error" role="alert">
            {failure}
          </div>
        )}
        {message && (
          <div className="license-success" role="status">
            {message}
          </div>
        )}
      </div>
    </Modal>
  )
}
