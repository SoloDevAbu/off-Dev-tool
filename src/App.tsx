import { useState } from 'react'
import { ArrowRight, Check, Terminal } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function App() {
  const [verified, setVerified] = useState(false)
  return (
    <main className="grid min-h-screen place-items-center bg-[#f3f6ef] p-6 text-primary">
      <section className="w-full max-w-md rounded-3xl border border-black/10 bg-white p-9 shadow-sm">
        <div className="mb-8 flex items-center gap-3">
          <Terminal className="size-11 rounded-xl bg-primary p-2 text-[#b8f383]" />
          <span className="font-mono text-xs uppercase tracking-widest">Development build</span>
        </div>
        <h1 className="text-4xl font-semibold tracking-tight">Offline Developer Toolbox</h1>
        <p role="status" className="my-6 text-sm text-slate-600">
          {verified ? 'Interface check passed.' : 'Ready for a local interface check.'}
        </p>
        <Button onClick={() => setVerified(!verified)}>
          {verified ? <>Reset <Check size={16} /></> : <>Check interface <ArrowRight size={16} /></>}
        </Button>
      </section>
    </main>
  )
}
