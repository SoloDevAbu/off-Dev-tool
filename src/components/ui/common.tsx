import * as Dialog from '@radix-ui/react-dialog'
import type { ReactNode } from 'react'
import { X, type LucideIcon } from 'lucide-react'
import { Button } from './button'

export function IconButton({ icon: Icon, label, onClick, active, disabled }: {
  icon: LucideIcon; label: string; onClick: () => void; active?: boolean; disabled?: boolean
}) {
  return <Button className="icon-btn" title={label} aria-label={label} aria-pressed={active}
    onClick={onClick} disabled={disabled}><Icon /></Button>
}

export function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  return <Dialog.Root open onOpenChange={open => { if (!open) close() }}>
    <Dialog.Portal>
      <Dialog.Overlay className="overlay" />
      <Dialog.Content className="modal" aria-describedby={undefined}>
        <div className="flex items-center justify-between">
          <Dialog.Title>{title}</Dialog.Title>
          <IconButton icon={X} label="Close" onClick={close} />
        </div>
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}

export function Toggle({ label, checked, change, disabled, id }: {
  label: string; checked: boolean; change: () => void; disabled?: boolean; id?: string
}) {
  return <label className="setting">{label}
    <input id={id} type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={change} />
  </label>
}

export function Notice({ message, error }: { message: string; error?: boolean }) {
  return <div className="notice" role={error ? 'alert' : 'status'}>{message}</div>
}
