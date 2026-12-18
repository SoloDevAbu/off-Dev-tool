import { Download, KeyRound } from 'lucide-react'
import type { Session } from '../session'
import { licenseLabel, type License } from '../license'
import { exportText } from '../platform'
import { findTool } from '../registry'
import { Button } from './ui/button'

export default function Expired({
  license,
  sessions,
  manage,
  notify,
}: {
  license: License
  sessions: Record<string, Session>
  manage: () => void
  notify: (message: string, error?: boolean) => void
}) {
  const downloads = Object.entries(sessions).flatMap(([id, data]) => {
    const title = findTool(id)?.title ?? 'Cron'
    const items: { label: string; text: string; bytes?: Uint8Array }[] = []
    if (data.input && (data.revision || data.input !== findTool(id)?.sample))
      items.push({ label: 'input', text: data.input })
    if (data.second) items.push({ label: 'second input', text: data.second })
    if (data.output || data.result?.bytes)
      items.push({ label: 'output', text: data.output, bytes: data.result?.bytes })
    return items.map((value) => ({ ...value, label: title + ' · ' + value.label }))
  })
  return (
    <div className="page">
      <section className="settings recovery">
        <h2>
          <KeyRound />
          {license.state === 'active' ? 'Tool outside your plan' : licenseLabel(license)}
        </h2>
        <p>
          {license.state === 'clock'
            ? 'Check the date and time on this computer.'
            : 'Activate or restore a license to continue using these tools.'}{' '}
          Your preferences and favorites are unchanged.
        </p>
        <Button variant="primary" onClick={manage}>
          Manage license
        </Button>
        <h2>Recover work</h2>
        <p>
          {downloads.length
            ? 'Save drafts and results before closing the app. Exports contain unencrypted data.'
            : 'No drafts to export in this session. Existing files stay on your device.'}
        </p>
        {downloads.map(({ label, text, bytes }) => (
          <div className="setting" key={label}>
            {label}
            <Button
              variant="outline"
              aria-label={'Export ' + label}
              onClick={async () => {
                try {
                  if (await exportText(text, bytes ? 'decoded.bin' : 'output.txt', bytes))
                    notify('Export saved')
                } catch {
                  notify('Export failed. Check the destination and try again.', true)
                }
              }}
            >
              <Download />
              Export
            </Button>
          </div>
        ))}
      </section>
    </div>
  )
}
