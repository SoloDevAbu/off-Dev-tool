import type { Options } from '../engine/options'

export function TextOptions({ id, o, change }: {
  id: string; o: Options; change: (patch: Partial<Options>) => void
}) {
  function field(key: keyof Options, label: string, size = 18) {
    return <label>{label}<input type="text" size={size} autoComplete="off" spellCheck={false}
      maxLength={4096} aria-label={label} value={String(o[key])} onChange={e => change({ [key]: e.target.value })} /></label>
  }
  function check(key: keyof Options, label: string) {
    return <label><input type="checkbox" checked={!!o[key]} onChange={e => change({ [key]: e.target.checked })} />{label}</label>
  }
  function examples(key: 'query' | 'pattern', choices: Record<string, string>) {
    return <select aria-label="Examples" value="" onChange={e => change({ [key]: e.target.value, ...(key === 'pattern' && { flags: 'g' }) })}>
      <option value="" disabled>Examples</option>
      {Object.entries(choices).map(([name, value]) => <option key={name} value={value}>{name}</option>)}
    </select>
  }
  if (id === 'regex') return <>
    {field('pattern', 'Pattern', 24)}{field('flags', 'Flags', 5)}
    {o.mode === 'Replace' && field('replacement', 'Replacement', 14)}
    {examples('pattern', { Tickets: '([A-Z]+)-([0-9]+)', Numbers: '\\d+', Email: '[\\w.+-]+@[\\w.-]+\\.[a-zA-Z]+', Date: '(\\d{4})-(\\d{2})-(\\d{2})' })}
  </>
  if (id === 'textDiff') return <>
    <select aria-label="Comparison level" value={o.level} onChange={e => change({ level: e.target.value })}>
      <option>Line</option><option>Word</option><option>Character</option>
    </select>
    <select aria-label="Comparison view" value={o.unified ? 'Unified' : 'Side by side'} onChange={e => change({ unified: e.target.value === 'Unified' })}>
      <option>Side by side</option><option>Unified</option>
    </select>
    {check('ignoreSpace', 'Ignore whitespace')}{check('ignoreCase', 'Ignore case')}
  </>
  if (id === 'path') return <>{field('query', 'JSONPath', 38)}
    {examples('query', { Titles: '$.books[*].title', 'First book': '$.books[0]', 'Under 10': '$.books[?@.price < 10]', 'All prices': '$..price' })}</>
  if (id === 'schema') return <>
    <label>Schema draft<select value={o.draft} onChange={e => change({ draft: e.target.value })}>
      <option>Auto</option><option>Draft 7</option><option>2019-09</option><option>2020-12</option>
    </select></label><span>Local references only</span>
  </>
  if (id === 'strings' && o.mode === 'Find and replace') return <>{field('find', 'Find')}{field('substitute', 'Replace with')}</>
  if (id === 'strings' && o.mode === 'Add prefix and suffix') return <>{field('prefix', 'Prefix')}{field('suffix', 'Suffix')}</>
  return null
}
