import type { Job, Result } from './tools'

export function handle(action: (data: Job) => Result | Promise<Result>) {
  self.onmessage = async ({ data }: MessageEvent<Job>) => {
    try { self.postMessage(await action(data)) }
    catch (error) {
      self.postMessage({ error: error instanceof Error && error.constructor === Error ? error.message : 'Invalid input. Check your settings.' })
    }
  }
}
