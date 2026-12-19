// Installer test helper. Synthetic in-memory transaction, no network or real keys.
import { development } from '../backend/development.mjs'
const { store, simulate } = development(':memory:')
try {
  const { id, key } = store.checkout()
  simulate(id, 'paid')
  process.stdout.write(store.issue(key, process.argv[2], 'activate'))
} finally {
  store.close()
}
