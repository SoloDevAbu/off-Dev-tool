import { emptySession, leaveSession } from './session'
import { describe, expect, test } from 'vitest'
import { defaults, readPreferences, savePreferences } from './platform'
import { findTool, search, tools } from './registry'

describe('tool catalog', () => {
  test('registers unique tools and matches a typo and keyword', () => {
    expect(new Set(tools.map(tool => tool.id)).size).toBe(tools.length)
    expect(search('workspce')[0].id).toBe('editor')
    expect(search('scratchpad')[0].id).toBe('editor')
    expect(findTool('json')?.title).toBe('JSON Formatter')
  })
  test('passes text unchanged and handles empty input', () => {
    const tool = findTool('editor')!
    for (const text of ['', '  hello\n🎉\n']) expect(tool.run!(text)).toBe(text)
  })
})
test('preferences discard removed tools and invalid settings', async () => {
  await savePreferences({ ...defaults, favorites: ['editor', 'missing'], theme: 'unknown', ratio: 134 })
  expect(await readPreferences()).toMatchObject({ favorites: ['editor'], theme: 'dark', ratio: 75 })
})


test('bounded result cache keeps drafts, generated values and the most recent derived result', () => {
  const output = 'x'.repeat(2500000)
  const draft = { ...emptySession, input: 'user draft', output, result: { output } }
  const generated = { ...draft, result: { output, ids: ['generated'] } }
  const sessions = leaveSession({ json: draft, yaml: draft, password: generated }, 'json')
  expect(sessions.yaml).toMatchObject({ input: 'user draft', output: '', request: -1 })
  expect(sessions.yaml.result).toBeUndefined()
  expect(sessions.json).toBe(draft)
  expect(sessions.password).toBe(generated)
  expect(leaveSession(sessions, 'missing')).toBe(sessions)
})

test('only allowlisted preferences can survive a restart', async () => {
  const names = tools.map(t => t.id)
  await savePreferences({ ...defaults, recent: [names[0], ...names],
    favorites: ['json', 'json', 'missing'], ratio: NaN, ...{ unexpected: 'canary' } })
  expect(await readPreferences()).toMatchObject({ratio: 50, favorites:['json'], recent:names.slice(0,8)})
  expect(localStorage.getItem('toolbox.preferences')).not.toContain('canary')
})

test('native preference ID allowlist agrees with the catalog', () => {
  const filenames = Object.keys(import.meta.glob('./tools/*.tool.ts'))
  expect(filenames.sort()).toEqual(tools.map(t=>'./tools/'+t.id+'.tool.ts').sort())
})

test('concurrent changes retain the latest valid preference snapshot', async () => {
  await Promise.all([savePreferences({...defaults, theme:'light'}), savePreferences({...defaults, theme:'system'})])
  expect((await readPreferences()).theme).toBe('system')
})
