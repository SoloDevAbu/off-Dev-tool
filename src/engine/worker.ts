import { processTool } from './tools'
import { handle } from './handler'
import { generate } from './generate'
import { qr } from './qr'
import { security } from './security'

handle(job => {
  switch (job.id) {
    case 'ulid': case 'password': case 'random': return generate(job.id, job.input, job.options)
    case 'qr': return qr(job.input, job.options)
    case 'hmac': case 'hash': return security(job)
    default: return processTool(job)
  }
})
