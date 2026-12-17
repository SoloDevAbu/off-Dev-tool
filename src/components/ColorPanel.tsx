import { Lock, LockOpen } from 'lucide-react'
import { Choice, Readings, type PanelProps } from './Readings'
import { Button } from './ui/button'
import { IconButton } from './ui/common'

function Picker({ name, value, set, parsed }: { name: string, value: string, set: (s: string) => void, parsed?: string }) {
  const literal = /^#[\da-f]{6}([\da-f]{2})?$/i.test(value) ? value : parsed
  const alpha = literal?.slice(7) ?? ''
  return <div className="picker"><label>{name}
    <input value={value} placeholder="#7455e8" maxLength={128} onChange={e => set(e.target.value)}/></label>
    <input type="color" aria-label={name + ' picker'} value={literal?.slice(0,7) ?? '#7455e8'}
      onChange={e => set(e.target.value + alpha)}/>
  </div>
}

export default function ColorPanel({ id, input, right, pending, result, options: o, write, change, copy }: PanelProps) {
  const palette = id === 'palette'
  const contrast = id === 'contrast'
  const colors = result?.swatches ?? []
  const locks = o.locked ?? {}
  const preview = /^#[\da-f]{6}([\da-f]{2})?$/i.test(input) ? input : colors[0]
  if (right && palette) return <div className="instrument" inert={pending} aria-busy={pending}>
    {[false,true].map(dark => <div className={'strip ' + (dark ? 'on-dark' : '')} key={String(dark)}>
      {colors.map((background,i) => <div key={i} style={{background}} />)}
    </div>)}
    <div className="swatches">{colors.map((background,i) => <div key={i}>
      <button title={'Copy color ' + (i+1)} onClick={() => copy(background)}><b style={{background}}/>{background}</button>
      <IconButton label={(locks[i] ? 'Unlock' : 'Lock') + ' color ' + (i+1)} active={!!locks[i]} icon={locks[i] ? Lock : LockOpen}
        onClick={() => {
          const locked = { ...locks }
          if (locked[i]) delete locked[i]
          else locked[i] = background
          change({ locked })
        }}/>
    </div>)}</div>
    <pre>{result?.output}</pre>
  </div>
  if (right) return <div className="instrument" inert={pending} aria-busy={pending}>
    {contrast ? <div className="type-sample" style={{color: colors[3], background: colors[4]}}>
      <strong>Readable by design</strong>
      <div>Normal text at 14 pixels</div>
      <span>Preview button</span>
    </div> : <div className="checkerboard"><div style={{background: preview}} /></div>}
    <Readings rows={result?.readings} copy={copy} />
    {contrast && !result?.readings?.some(([key]) => key.includes('Try for 7')) && (result?.ratio ?? 7) < 7 &&
      <p>To reach 7:1, also change the background.</p>}
  </div>
  return <div className="instrument">
    <Picker name={contrast ? 'Foreground' : palette ? 'Base color' : 'Color'} value={input} set={text => write(text)} parsed={result?.picker}/>
    {palette ? <>
      <Choice label="Palette" values={['Analogous','Complementary','Triadic','Monochromatic','Split complementary','Shades','Tints','Gradient']}
        current={o.harmony} set={harmony => change({harmony})}/>
      {o.harmony === 'Gradient' && <Picker name="End color" parsed={result?.endpoint} value={o.background ?? '#f5bc59'} set={background => change({ background })}/>}
      <label>Colors · {o.count ?? 6}<input type="range" min="2" max="16" value={o.count ?? 6} onChange={e => change({count: Number(e.target.value)})}/></label>
      <Choice label="Export format" values={['CSS','JSON','Tailwind']} current={o.paletteFormat} set={paletteFormat => change({paletteFormat})}/>
      <div className="chips"><Button variant="outline" disabled={!input} onClick={() => change({rotation: ((o.rotation ?? 0) + 37) % 360})}>Regenerate</Button>
        <Button disabled={!Object.keys(locks).length && !o.rotation} onClick={() => change({locked: {},rotation: 0})}>Reset palette</Button></div>
      <p>Regenerate rotates unlocked hues. Lock a swatch to keep its position or click the value to copy.</p>
    </> : contrast ? <>
      <Picker name="Background" value={o.background ?? '#ffffff'} set={background => change({background})} parsed={colors[1]}/>
      <Picker name="Opaque backing" value={o.backing ?? '#ffffff'} set={backing => change({backing})} parsed={colors[2]}/>
      <Button variant="outline" disabled={!input} onClick={() => write(o.background ?? '#ffffff', {background: input})}>Swap colors</Button>
      <p>Transparent layers are composited over the backing. Large text starts at 18 pt regular or 14 pt bold. Suggested foregrounds are opaque.</p>
    </> : <>
      <label>Alpha<input type="range" min={0} max={255} disabled={!preview}
        value={parseInt(preview?.slice(7) || 'ff',16)}
        onChange={e => write(preview.slice(0,7) + Number(e.target.value).toString(16).padStart(2,'0'))}/></label>
      <p>Enter a CSS color, HSV or CMYK. Alpha uses 8-bit steps. HSV is for design tools. CMYK is approximate and depends on the print profile.</p>
      <div className="chips">{['#7455e8','rgb(20 184 166 / 80%)','oklch(75% 0.14 65)'].map(text =>
        <Button key={text} variant="outline" onClick={() => write(text)}>{text}</Button>)}</div>
    </>}
  </div>
}
