import { expect, test } from 'vitest'
import { allowed, licenseLabel, type License } from './license'

const trial: License = {
  device: 'installation',
  mode: 'development',
  trialEnd: 1800000000,
  days: 14,
  state: 'trial',
  plan: null,
  limit: 2,
  tail: null,
  tools: ['*'],
  until: null,
}
test('all trial tools, scoped access and empty access', () => {
  expect(allowed(trial, 'hash')).toBe(true)
  const scoped: License = { ...trial, plan: 'lifetime', state: 'active', tools: ['hash'] }
  expect(allowed(scoped, 'hash')).toBe(true)
  expect(allowed(scoped, 'aes')).toBe(false)
  expect(allowed({ ...trial, state: 'expired', tools: [] }, 'editor')).toBe(false)
})
test('expiry and clock status labels do not include IDs or secrets', () => {
  expect(licenseLabel({ ...trial, days: 1 })).toBe('Trial · 1 day left')
  expect(licenseLabel({ ...trial, state: 'expired' })).toBe('Trial expired')
  expect(licenseLabel({ ...trial, state: 'expired', plan: 'subscription' })).toBe('Subscription expired')
  expect(licenseLabel({ ...trial, state: 'clock' })).toContain('clock')
  expect(licenseLabel({ ...trial, state: 'active', plan: 'lifetime', tail: 'abcdef' })).toBe(
    'Lifetime license',
  )
})
