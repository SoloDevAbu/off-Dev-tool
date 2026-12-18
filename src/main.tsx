import { createRoot } from 'react-dom/client'
import { diagnose } from './platform'
import { App } from './App'
import './index.css'

const renderFailure = () => diagnose('Render')
createRoot(document.getElementById('root')!, import.meta.env.PROD ? {
  onCaughtError: renderFailure, onRecoverableError: renderFailure,
  onUncaughtError: () => {
    renderFailure()
    document.getElementById('root')!.textContent = 'Unable to open the application. Close and reopen it to retry.'
  },
} : undefined).render(<App />)
