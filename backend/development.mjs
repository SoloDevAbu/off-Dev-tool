// Public synthetic fixture for repeatable, non-commercial review builds only.
// No production adapter imports this module.
import { createPrivateKey } from 'node:crypto'
import { MockProvider } from './provider.mjs'
import { service } from './service.mjs'
export function development(path, options = {}) {
  const provider = new MockProvider()
  const offer = 'mock-lifetime'
  const signer = createPrivateKey({
    format: 'der',
    type: 'pkcs8',
    key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.alloc(32, 9)]),
  })
  const config = { path, mode: 'development', kid: 'demo', offer, signer, provider, ...options }
  const store = service(config)
  function simulate(id, kind) {
    const now = Math.floor(Date.now() / 1000)
    return store.webhook(...provider.simulate({ id, offer }, kind, now))
  }
  return { store, simulate, config }
}
