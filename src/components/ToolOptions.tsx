import { TextOptions } from './TextOptions'
import { FormatOptions } from './FormatOptions'
import { UtilityFields } from './UtilityFields'
import type { Tool } from '../registry'
import type { Options } from '../engine/tools'

export function ToolOptions({ tool, options, change, loadSchema }: {
  loadSchema: (text: string) => void
  tool: Tool; options: Options; change: (options: Partial<Options>) => void
}) {
  function toggle(key: 'urlSafe' | 'automatic' | 'upper' | 'compact' | 'asJson', title: string) {
    return <label><input type="checkbox" checked={options[key]}
      onChange={() => change({ [key]: !options[key] })} />{title}</label>
  }
  return <div className="tool-options">
    {tool.modes!.length > 1 && <select aria-label="Operation" title="Operation" value={options.mode}
      onChange={event => change({ mode: event.target.value })}>
      {tool.modes!.map(mode => <option key={mode}>{mode}</option>)}
    </select>}
    {tool.id === 'schema' && <select aria-label="Sample schema" value="" onChange={e => loadSchema(e.target.value)}>
      <option disabled value="">Sample schemas</option><option value={tool.second}>Contact</option>
      <option value={'{"type":"object","required":["id"],"properties":{"id":{"type":"integer"}}}'}>Record ID</option>
      <option value={'{"type":"array","items":{"type":"string"}}'}>String list</option>
    </select>}
    {tool.engine === 'text' ? <TextOptions id={tool.id} o={options} change={change} /> : tool.engine && <FormatOptions id={tool.id} o={options} change={change} />}
    <UtilityFields toolbar id={tool.id} o={options} change={change} />
    {tool.id === 'json' && options.mode === 'Format' &&
      <select aria-label="Indentation" title="Indentation" value={options.indent}
        onChange={event => change({ indent: event.target.value })}>
        <option value="  ">2 spaces</option><option value="    ">4 spaces</option><option value={'\t'}>Tabs</option>
      </select>}
    {tool.id === 'base64' && <>{toggle('urlSafe', 'URL-safe')}{toggle('automatic', 'Automatic')}</>}
    {tool.id === 'uuid' && options.mode === 'Generate' && <>
      <select aria-label="UUID version" value={options.version}
        onChange={event => change({ version: event.target.value as Options['version'] })}>
        <option>v1</option><option>v4</option><option>v7</option>
      </select>
      <label>Quantity <input type="number" min="1" max="10000" value={options.quantity}
        onChange={event => change({ quantity: event.target.value })} /></label>
      {toggle('upper', 'Uppercase')}{toggle('compact', 'No hyphens')}{toggle('asJson', 'JSON')}
    </>}
    {tool.id === 'jwt' && <strong>Decoded only · Signature not verified</strong>}
    {tool.id === 'compare' && <span>Object key order ignored · Arrays compared by position</span>}
  </div>
}
