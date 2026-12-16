import type { Options } from '../engine/options'

export function FormatOptions({ id, o, change }: {
  id: string; o: Options; change: (values: Partial<Options>) => void
}) {
  function choice(key: keyof Options, label: string, values: string[]) {
    return <label>{label}<select aria-label={label} value={String(o[key])} onChange={e => change({ [key]: e.target.value })}>
      {values.map(v => <option key={v}>{v}</option>)}
    </select></label>
  }
  function toggle(key: keyof Options, label: string) {
    return <label><input type="checkbox" checked={!!o[key]} onChange={e => change({ [key]: e.target.checked })} />{label}</label>
  }
  const pretty = id === 'script' || id === 'styles'
  return <>
    {id === 'script' && choice('script', 'Language', ['JavaScript', 'TypeScript', 'JSX', 'TSX'])}
    {id === 'styles' && choice('styles', 'Language', ['HTML', 'CSS', 'SCSS'])}
    {id === 'sql' && choice('dialect', 'Dialect', ['PostgreSQL', 'MySQL', 'SQLite', 'MariaDB', 'SQL Server'])}
    {(o.mode === 'Format' || id === 'yaml' || id === 'xmlData' || o.mode === 'CSV → JSON') &&
      <label>Indent<select aria-label="Indentation" value={o.indent} onChange={e => change({ indent: e.target.value })}>
        <option value="  ">2 spaces</option><option value="    ">4 spaces</option>
        {id !== 'yaml' && <option value={'\t'}>Tabs</option>}
      </select></label>}
    {pretty && o.mode === 'Format' && <>
      <label>Width<input type="number" min="20" max="320" value={o.width} onChange={e => change({ width: e.target.value })} /></label>
      {(id === 'script' || o.styles !== 'HTML') && toggle('single', 'Single quotes')}
      {id === 'script' && toggle('semi', 'Semicolons')}
    </>}
    {id === 'sql' && choice('casing', 'Keywords', ['Upper', 'Lower', 'Preserve'])}
    {id === 'csv' && <>
      {choice('delimiter', 'Delimiter', ['Comma', 'Semicolon', 'Tab', 'Pipe'])}
      {toggle('headers', 'Headers')}
      {o.mode === 'JSON → CSV' && choice('nested', 'Nested', ['JSON cells', 'Flatten', 'Reject'])}
      {toggle('table', 'Table preview')}
    </>}
    {id === 'xmlData' && <>{toggle('attributes', 'Attributes (@_)')}{toggle('namespaces', 'Keep namespaces')}</>}
    {id === 'entities' && o.mode === 'Encode' && choice('entity', 'References', ['Named', 'Decimal', 'Hexadecimal'])}
  </>
}
