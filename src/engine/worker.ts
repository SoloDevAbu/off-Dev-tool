import { processTool, type Job } from './tools'

self.onmessage = ({ data }: MessageEvent<Job>) => {
  try { self.postMessage(processTool(data)) }
  catch (error) { self.postMessage({ error: error instanceof Error ? error.message : 'Invalid input' }) }
}
