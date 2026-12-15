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
