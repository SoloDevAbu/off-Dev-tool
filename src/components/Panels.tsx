import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { GripVertical } from 'lucide-react'
import type { Preferences } from '../platform'

export interface Layout {
  prefs: Preferences
  narrow: boolean
  full: string
  setFull: (panel: string) => void
  setPrefs: (change: Partial<Preferences>) => void
}
export function Panels({ prefs, setPrefs, narrow, full, left, right }: Omit<Layout,'setFull'> & { left: ReactNode, right: ReactNode }) {
  const pending = useRef<number | undefined>(undefined)
  const [drag, setDrag] = useState<number>()
  const container = useRef<HTMLDivElement>(null)
  const stacked = narrow || prefs.stacked
  const ratio = prefs.ratio
  const clamp = (n: number) => Math.max(25, Math.min(75, Math.round(n)))
  return <div ref={container} className={'panels ' + (stacked ? 'stacked ' : '') + (full ? 'full' : '')}
      style={{ '--split': (drag ?? ratio) + '%', '--code-size': prefs.fontSize + 'px' } as CSSProperties}>
    {left}
    {!full && <div role="separator" aria-label="Resize panels" aria-orientation={stacked ? 'horizontal' : 'vertical'}
      aria-valuemin={25} aria-valuemax={75} aria-valuenow={drag ?? ratio} tabIndex={0} className="divider"
      onDoubleClick={() => setPrefs({ ratio: 50 })}
      onKeyDown={event => {
        if (event.key === 'Home' || event.key === 'End' || event.key === 'Enter') {
          event.preventDefault()
          setPrefs({ ratio: event.key === 'Home' ? 25 : event.key === 'End' ? 75 : 50 })
          return
        }
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
          event.preventDefault()
          setPrefs({ ratio: clamp(ratio + (['ArrowRight', 'ArrowDown'].includes(event.key) ? 5 : -5)) })
        }
      }}
      onPointerDown={event => event.currentTarget.setPointerCapture(event.pointerId)}
      onPointerMove={event => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
        const box = container.current!.getBoundingClientRect()
        pending.current = clamp(100 * (stacked ? (event.clientY - box.top) / box.height : (event.clientX - box.left) / box.width))
        setDrag(pending.current)
      }}
      onPointerCancel={() => { pending.current = undefined; setDrag(undefined) }}
      onPointerUp={() => { if (pending.current) setPrefs({ ratio: pending.current }); pending.current = undefined; setDrag(undefined) }}>
      <GripVertical />
    </div>}
    {right}
  </div>
}
