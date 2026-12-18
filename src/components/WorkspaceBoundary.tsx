import { Component, type ReactNode } from 'react'
import { diagnose } from '../platform'
import { Button } from './ui/button'

// Keep the shell and other drafts reachable after a tool/render failure.
// Exception text and component stacks can contain user data.
export class WorkspaceBoundary extends Component<{children:ReactNode}> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { diagnose('Render') }
  render() {
    if (!this.state.failed) return this.props.children
    return <section className="empty" role="alert">
      <h3>This workspace could not open</h3>
      <p>Try again or choose another tool. Reset clears this workspace.</p>
      <Button variant="outline" onClick={() => this.setState({ failed: false })}>Try again</Button>
    </section>
  }
}
