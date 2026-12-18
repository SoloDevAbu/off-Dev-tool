import { useEffect, useRef, useState, type RefObject } from 'react'
import { Channel, invoke, isTauri } from '@tauri-apps/api/core'
import { ArrowRight, ArrowRightToLine, ArrowLeftFromLine, Clipboard, Copy, Download, Eye, EyeOff,
  FileKey, KeyRound, Maximize2, Minimize2, ShieldCheck, Trash2, Upload } from 'lucide-react'
import type { Tool } from '../registry'
import { diagnose, copy, exportText, paste } from '../platform'
import { Panels, type Layout } from './Panels'
import { IconButton, Modal } from './ui/common'
import { Button } from './ui/button'
import { Choice } from './Readings'
import './crypto.css'

type Field = RefObject<HTMLInputElement | HTMLTextAreaElement | null>
type Props = Layout & { tool: Tool, sample: boolean, notify: (text: string, error?: boolean) => void }
interface Reply { output: string, status: string, private: string, public: string, salt: string }
const formats = ['Hex', 'Base64']
const actions: Record<string,string> = {
  hash:'Hash password', verify:'Verify password', encrypt:'Encrypt', decrypt:'Decrypt',
  derive:'Derive key', sign:'Sign', check:'Verify signature',
}
const names: Record<string,string> = {
  A256GCM:'AES-256-GCM', C20P:'ChaCha20-Poly1305', XC20P:'XChaCha20-Poly1305',
  Argon2id:'Argon2id · Recommended', bcrypt:'bcrypt · Legacy compatibility',
  'PBKDF2-SHA256':'PBKDF2-HMAC-SHA256', 'PBKDF2-SHA512':'PBKDF2-HMAC-SHA512',
  Ed25519:'Ed25519', Ed25519ph:'Ed25519ph · Streaming',
}
const limit = 1024 * 1024
let nextId = 2

// Secret fields are uncontrolled. Neither the global session cache nor the
// preference store receives the contents of this panel.
export default function CryptoWorkspace({ tool, sample, notify, full, setFull, ...layout }: Props) {
  const desktop = isTauri()
  const hash = tool.id === 'passwordHash'
  const kdf = tool.id === 'derive'
  const sign = tool.id === 'signature'
  const encryption = !sign && !kdf && !hash
  const algorithms = hash ? ['Argon2id','bcrypt'] : kdf ? ['Argon2id','PBKDF2-SHA256','PBKDF2-SHA512'] :
    sign ? ['Ed25519','Ed25519ph'] : tool.id === 'aes' ? ['A256GCM'] : ['C20P','XC20P']
  const modes = hash ? ['hash','verify'] : kdf ? ['derive'] : sign ? ['sign','check'] : ['encrypt','decrypt']
  const [action, setAction] = useState(modes[0])
  const [algorithm, setAlgorithm] = useState(algorithms[0])
  const [raw, setRaw] = useState(false)
  const [file, setFile] = useState(false)
  const [stream, setStream] = useState(false)
  const [format, setFormat] = useState(encryption ? 'JWE' : 'Hex')
  const [keyFormat, setKeyFormat] = useState('Hex')
  const [busy, setBusy] = useState(false)
  const [percent, setPercent] = useState<number>()
  const [status, setStatus] = useState(sample ? (desktop ? 'Processing…' : 'Synthetic sample · Desktop required') : '')
  const [error, setError] = useState('')
  const [visible, reveal] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [hasKey, setHasKey] = useState(false)
  const [hasPublic, setHasPublic] = useState(false)
  const [hasResult, setHasResult] = useState(false)
  const [showDerived, setShowDerived] = useState(false)
  const secret = useRef<HTMLInputElement>(null)
  const publicKey = useRef<HTMLInputElement>(null)
  const salt = useRef<HTMLInputElement>(null)
  const message = useRef<HTMLTextAreaElement>(null)
  const encoded = useRef<HTMLTextAreaElement>(null)
  const output = useRef<HTMLTextAreaElement>(null)
  const settings = useRef<HTMLDivElement>(null)
  const running = useRef(0)
  const version = useRef(0)
  const isCheck = action === 'check'
  const isVerify = isCheck || action === 'verify'
  const isKey = sign || raw
  const usesMessage = (sign || encryption) && !file
  const main = usesMessage ? message : isVerify ? encoded : secret
  const heading = hash ? 'Password hash' : kdf ? 'Derived key' : sign ? 'Signature' : action === 'encrypt' ? 'Encrypted data' : 'Plaintext'

  function clearOutput() {
    version.current++
    setHasResult(false)
    setStatus('')
    setError('')
    setShowDerived(false)
    if (output.current) output.current.value = ''
  }
  function clearKey() {
    if (secret.current) secret.current.value = ''
    if (publicKey.current) publicKey.current.value = ''
    setHasKey(false)
    setHasPublic(false)
    reveal(false)
  }
  function clearAll() {
    clearOutput()
    clearKey()
    for (const field of [salt, message, encoded]) if (field.current) field.current.value = ''
  }
  function cancel() {
    const id = running.current
    if (id) {
      running.current = 0
      void invoke('cancel_crypto',{id}).catch(() => {})
    }
  }

  async function run(operation = action) {
    if (running.current || !desktop) return
    clearOutput()
    const id = ++nextId
    running.current = id
    setFull('')
    setBusy(true)
    setPercent(undefined)
    const number = (name: string) => Number(settings.current?.querySelector<HTMLInputElement>('[name="' + name + '"]')?.value ?? 0)
    const extra = ['key','pair','salt'].includes(operation)
    const fromFile = file && !extra
    try {
      const progress = new Channel<number>(n => { if (running.current === id) setPercent(n) })
      const reply = await invoke<Reply>('crypto_action',{ id, progress, job: {
        action: operation, algorithm, format: extra ? keyFormat : format, key_format: keyFormat,
        input: !extra && usesMessage ? message.current!.value : '',
        secret: extra || isCheck ? '' : secret.current!.value,
        encoded: !extra && isVerify ? encoded.current!.value : '',
        public: !extra && isCheck ? publicKey.current!.value : '',
        memory: number('memory') * 1024, passes: number('passes'), cost: number('cost'),
        rounds: number('rounds'), length: number('length'), salt: !extra && kdf ? salt.current!.value : '',
        raw, file: fromFile, stream: fromFile && stream,
      }})
      if (running.current !== id) return
      if (operation === 'salt') salt.current!.value = reply.output
      else if (reply.private) {
        secret.current!.value = reply.private
        reveal(false)
        setHasKey(true)
      } else {
        if (reply.salt) salt.current!.value = reply.salt
        output.current!.value = reply.output
        setHasResult(!(encryption && file))
      }
      if (reply.public) {
        publicKey.current!.value = reply.public
        setHasPublic(true)
      }
      setStatus(reply.status)
    } catch (reason) {
      if (running.current === id) setError(typeof reason === 'string' && reason.length < 160 ? reason : 'Operation failed. Check the input and parameters.')
    } finally {
      if (running.current === id) { running.current = 0; setBusy(false) }
    }
  }

  useEffect(() => {
    const fields = [secret, publicKey, salt, message, encoded, output].map(f => f.current)
    if (sample) {
      // Published RFC 8032 test seed. Never use generated credentials in fixtures.
      secret.current!.value = sign ? '9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60' : 'Synthetic example only · 42'
      if (message.current) message.current.value = 'Release notes · café 🌍'
      if (salt.current) salt.current.value = '000102030405060708090a0b0c0d0e0f'
    }
    const timer = sample && desktop ? window.setTimeout(() => void run(), 0) : undefined
    return () => {
      window.clearTimeout(timer)
      cancel()
      version.current++
      for (const field of fields) if (field) field.value = ''
    }
  }, [])

  async function read(target: Field, item?: File) {
    clearOutput()
    // A failed import must not leave a previous private credential active.
    if (target === secret) clearKey()
    if (target === publicKey && publicKey.current) {
      publicKey.current.value = ''
      setHasPublic(false)
    }
    const token = version.current
    try {
      if (item && item.size > limit) throw new Error()
      const value = item ? new TextDecoder('utf-8',{fatal:true}).decode(await item.arrayBuffer()) : await paste()
      const field = target.current
      if (version.current !== token || !field) return
      const text = field instanceof HTMLInputElement && isKey ? value.trim() : value
      if (new TextEncoder().encode(value).length > limit || (field instanceof HTMLInputElement && /[\r\n]/.test(text))) throw new Error()
      clearOutput()
      field.value = text
      if (target === secret) {
        setHasKey(!!field.value)
        if (sign) {publicKey.current!.value='';setHasPublic(false)}
      }
      if (target === publicKey) setHasPublic(!!text)
    } catch { if (version.current === token) setError('Check the clipboard or use UTF-8 text up to 1 MiB. Passwords must be single-line.') }
  }
  function importer(target: Field, name: string) {
    return <label className="crypto-import" title={name}><Upload/>{name}
      <input type="file" aria-label={name} disabled={busy} onChange={e => {
        // The fieldset change handler would invalidate the pending read.
        e.stopPropagation()
        const item = e.target.files?.[0]
        e.target.value = ''
        if (item) void read(target,item)
      }}/>
    </label>
  }
  async function send(field:Field,save:boolean) {
    const value = field.current?.value
    if (!value) return
    try {
      if (save) { if (await exportText(value, field===secret || kdf && field===output ? 'secret-key.txt' : 'output.txt')) notify('Exported') }
      else { await copy(value); notify('Copied') }
    } catch { diagnose(save ? 'Export' : 'Clipboard'); notify('Clipboard or export unavailable.',true) }
  }
  function numeric(label:string,name:string,min:number,max:number,value:number) {
    return <label>{label}<input key={algorithm} name={name} type="number" min={min} max={max} defaultValue={value}/></label>
  }
  function changeMode(next:string,transfer=false) {
    const result = output.current!.value
    setAction(next)
    reveal(false)
    if (sign && next==='check') {secret.current!.value='';setHasKey(false)}
    if (transfer && encryption && message.current) message.current.value=result
    if (transfer && !encryption && encoded.current) encoded.current.value=result
    clearOutput()
  }
  function expand(name:string) {
    return <IconButton icon={full ? Minimize2 : Maximize2} label={(full ? 'Restore ' : 'Expand ') + name}
      onClick={() => setFull(full ? '' : name)} />
  }
  const textProps = { autoComplete:'off', spellCheck:false, autoCorrect:'off', autoCapitalize:'none' }
  const left = <section className="panel" aria-label="Input" hidden={full === 'Output'}>
    <div className="panel-head">
      <h2><ArrowRightToLine/>Input</h2>
      {(!file || isVerify) && <><Button title="Paste" disabled={busy} onClick={() => read(main)}><Clipboard/>Paste</Button>
        {importer(main,'Import')}</>}
      <i/><IconButton icon={Trash2} label="Clear input" disabled={busy} onClick={clearAll}/>{expand('Input')}
    </div>
    <div className="instrument security-form" ref={settings}>
      <fieldset disabled={busy} onChange={clearOutput}>
        {sample && <p className="sample-caution">Public sample credentials · Reset before using your own data.</p>}
        <div className="field-grid">
          <label>Operation<select aria-label="Operation" value={action} onChange={e => changeMode(e.target.value)}>
            {modes.map(key => <option key={key} value={key}>{actions[key]}</option>)}</select></label>
          <label>Algorithm<select aria-label="Algorithm" value={algorithm} onChange={e => setAlgorithm(e.target.value)}>
            {algorithms.filter(a => a!=='Ed25519ph' || file).map(a => <option key={a} value={a}>{names[a]}</option>)}</select></label>
        </div>
        {(sign || encryption) && <div className="field-grid">
          <Choice label="Source" values={['Text','File']} current={file?'File':'Text'} set={v => {
            setFile(v==='File'); setStream(false)
            if (sign) setAlgorithm('Ed25519')
            if (message.current) message.current.value=''
          }}/>
          {encryption && <Choice label="Key mode" values={['Password','Raw key']} current={raw?'Raw key':'Password'}
            set={v => { clearKey(); setRaw(v==='Raw key'); setStream(false) }}/>}
        </div>}
        {file && encryption && raw && <Choice label="File format" values={['Compact JWE','Streaming v2']} current={stream?'Streaming v2':'Compact JWE'}
          set={v => setStream(v==='Streaming v2')}/>}
        {!isCheck && <>
          <div className="security-key">
            <label>{sign?'Private seed':raw?'Raw key':'Password'}
              <input {...textProps} ref={secret} type={visible?'text':'password'} onChange={e => {
                setHasKey(!!e.target.value)
                if (sign) {publicKey.current!.value='';setHasPublic(false)}
              }}/></label>
            <IconButton label={visible?'Hide secret':'Show secret'} icon={visible?EyeOff:Eye} onClick={() => reveal(!visible)}/>
          </div>
          {isKey && <div className="chips">
            <Button variant="outline" disabled={!desktop} onClick={() => run(sign?'pair':'key')}><KeyRound/>{sign?'Generate pair':'Generate key'}</Button>
            {importer(secret,'Import key')}
            <Button disabled={!hasKey} onClick={() => setConfirm(true)}>Export private key</Button>
          </div>}
        </>}
        {sign && <div className="security-key">
          <label>Public key<input {...textProps} ref={publicKey} readOnly={!isCheck} placeholder={isCheck?'32-byte public key':'Shown after signing'}
            onChange={e => setHasPublic(!!e.target.value)}/></label>
          {isCheck && importer(publicKey,'Import public')}
          <IconButton icon={Copy} label="Copy public key" disabled={!hasPublic} onClick={() => send(publicKey,false)}/>
          <IconButton icon={Download} label="Export public key" disabled={!hasPublic} onClick={() => send(publicKey,true)}/>
        </div>}
        {usesMessage && <label>{action==='decrypt'?'Encrypted data':'Message'}<textarea ref={message} rows={3} {...textProps}/></label>}
        {(hash || sign) && <label hidden={!isVerify}>{hash?'Encoded hash':'Detached signature'}
          <textarea ref={encoded} rows={3} {...textProps}/></label>}
        {kdf && <div className="security-key"><label>Salt · Hex<input {...textProps} ref={salt} placeholder="Generate automatically"/></label>
          <Button variant="outline" disabled={!desktop} onClick={() => run('salt')}>New salt</Button>
          <IconButton icon={Copy} label="Copy salt" onClick={() => send(salt,false)}/></div>}
        <div className="field-grid">
          {(hash && !isVerify || kdf) && (algorithm==='Argon2id' ? <>
            {numeric('Memory · MiB','memory',19,128,64)}{numeric('Passes','passes',2,6,3)}
          </> : hash ? numeric('Cost','cost',10,14,12) :
            numeric('Iterations','rounds',algorithm==='PBKDF2-SHA256'?600000:210000,2000000,algorithm==='PBKDF2-SHA256'?600000:210000))}
          {kdf && numeric('Key bytes','length',16,64,32)}
          {isKey && <Choice label="Key encoding" values={formats} current={keyFormat} set={v => {clearKey();setKeyFormat(v)}}/>}
          {!hash && !stream && <Choice label={sign?'Signature encoding':encryption?'JWE encoding':'Key output'}
            values={encryption?['JWE',...formats]:formats} current={format} set={setFormat}/>}
        </div>
        <p>{hash ? (algorithm==='bcrypt'?'Legacy compatibility only. Maximum 72 UTF-8 bytes.':'Argon2id uses a fresh salt for each password. Verification reads the encoded costs.') :
          kdf ? 'Keep the salt, algorithm and settings to reproduce this key. Use a different salt for each purpose.' :
          sign ? (file?'Pure Ed25519 allows 8 MiB. For larger files use Ed25519ph on both sides.':'Use a 32-byte private seed to sign. Verification uses only the public key.') :
          stream ? 'Binary crypt-io v2. Save the raw key separately. Authentication precedes release.' :
          'Compact JWE uses fresh random nonces. Use a unique key per algorithm. For files over 8 MiB choose Raw key and Streaming v2.'}</p>
        {file && <p>Choose the file in the native dialog when you run the operation. Existing files are never replaced.</p>}
      </fieldset>
    </div>
    <div className="panel-foot">
      <Button className="ml-auto" data-crypto-run variant="primary" disabled={busy || !desktop} onClick={() => run()}>
        {actions[action]}{file?' file':''}<ArrowRight/></Button>
    </div>
  </section>
  const right = <section className="panel" aria-label="Output" hidden={full==='Input'}>
    <div className="panel-head">
      <h2><ArrowLeftFromLine/>Output</h2>
      <Button title="Export" disabled={!hasResult} onClick={() => kdf?setConfirm(true):send(output,true)}><Download/>Export</Button>
      <Button title="Copy" disabled={!hasResult} onClick={() => send(output,false)}><Copy/>Copy</Button>
      <i/><IconButton label="Clear output" disabled={busy} onClick={clearOutput} icon={Trash2}/>{expand('Output')}
    </div>
    <div className="instrument security-results">
      {!hasResult ? <div className="empty"><FileKey/>
        <h3>{busy?'Processing locally…':status || (desktop?'Ready for input':'Desktop required')}</h3>
        <p>{desktop?tool.description:'Run this operation in the desktop app. Secrets are processed locally in Rust.'}</p>
        {busy && <progress aria-label="Operation progress" max={100} value={percent}/>}</div> :
        <div className="security-title"><ShieldCheck/>{isVerify?'Verified':heading}</div>}
      <textarea ref={output} {...textProps} aria-label="Result" readOnly hidden={!hasResult || kdf && !showDerived}/>
      {kdf && hasResult && <Button variant="outline" onClick={() => setShowDerived(!showDerived)}>{showDerived?'Hide key':'Reveal derived key'}</Button>}
      {hasResult && !isVerify && !kdf && <Button variant="outline" onClick={() => changeMode(action==='decrypt' ? 'encrypt' : modes[1],true)}>
        {hash?'Verify this hash':sign?'Verify this signature':action==='encrypt'?'Decrypt this result':'Use plaintext'}<ArrowRight/></Button>}
    </div>
    <div className="panel-foot"><span>Local only · Cleared on exit</span></div>
  </section>
  return <>
    <div className={'feedback'+(error?' invalid':'')} role={error?'alert':'status'}>
      {busy?<>Processing… {percent!==undefined && percent+'%'}<button className="cancel" onClick={() => {
        cancel();setBusy(false);setStatus('Cancellation requested')
      }}>Cancel</button></>:error || status || 'Waiting for input'}
    </div>
    <Panels {...layout} full={full} left={left} right={right}/>
    {confirm && <Modal title="Export secret key?" close={() => setConfirm(false)}>
      <p>This writes an unencrypted key. Anyone with access to the file can use it. Store it securely.</p>
      <div className="flex justify-end gap-2 mt-4"><Button onClick={() => setConfirm(false)}>Cancel</Button>
        <Button variant="primary" onClick={() => {setConfirm(false);void send(kdf?output:secret,true)}}>Export unencrypted</Button></div>
    </Modal>}
  </>
}
