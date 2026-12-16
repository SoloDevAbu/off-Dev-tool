import { ZxcvbnFactory } from '@zxcvbn-ts/core'
import * as common from '@zxcvbn-ts/language-common'
import * as en from '@zxcvbn-ts/language-en'
import type { Result } from './tools'

const checker = new ZxcvbnFactory({
  dictionary: { ...common.dictionary, ...en.dictionary },
  graphs: common.adjacencyGraphs, translations: en.translations,
})
export function strength(password: string): Result {
  if (!password || password.length > 256) throw new Error('Enter a password of 1–256 characters.')
  const { score, guesses, feedback, sequence, crackTimes } = checker.check(password)
  const status = ['Very weak', 'Weak', 'Fair', 'Good', 'Strong'][score] + ' · ' + score + '/4'
  const details = [
    'Estimated guesses · ' + guesses.toPrecision(3),
    'Offline at 10 billion guesses/sec · ' + crackTimes.offlineFastHashingXPerSecond.display,
    'Online at 10 guesses/sec · ' + crackTimes.onlineNoThrottlingXPerSecond.display,
    'Patterns · ' + [...new Set(sequence.map(s => s.pattern))].join(', '),
    feedback.warning || '', ...feedback.suggestions,
    'Use a unique password for each account. These estimates depend on the attack rate.',
  ].filter(Boolean)
  return { status, details, rating: score, output: [status, ...details].join('\n') }
}
