import type { Job, Result } from './tools'

export function handle(action: (data: Job) => Result | Promise<Result>) {
  self.onmessage = async ({ data }: MessageEvent<Job>) => {
    try {
      const result = await action(data)
      if (result.output.length > 16 * 1024 * 1024) throw new Error('Result too large. Use a smaller input.')
      // The single-use worker no longer needs the decoded buffer after delivery.
      self.postMessage(result, { transfer: result.bytes ? [result.bytes.buffer] : [] })
    }
    catch (error) {
      self.postMessage({ error: error instanceof Error && error.constructor === Error ? error.message : 'Invalid input. Check your settings.' })
    }
  }
}
