(() => {
  // This build uses a separate app identifier and preference store.
  const samples = [
    ['JSON Formatter', 'Valid JSON'],
    ['JSON Compare', '2 modified'],
    ['Base64', 'bytes encoded'],
    ['URL Encoder', 'Ready'],
    ['JWT Decoder', 'Expired'],
    ['UUID Generator', '1 generated'],
    ['ULID Generator', 'Valid ULID'],
    ['Password Generator', '5 generated'],
    ['Password Strength Checker', '/4'],
    ['Hash Generator', 'SHA-256'],
    ['HMAC Generator', 'HMAC-SHA256'],
    ['Random String Generator', '5 generated'],
    ['Mock Data Generator', '5 records'],
    ['JS & TS Formatter', 'Formatted'],
    ['HTML & CSS Formatter', 'Formatted'],
    ['SQL Formatter', 'Formatted'],
    ['XML Formatter', 'Valid XML'],
    ['JSON ↔ YAML', 'Converted'],
    ['JSON ↔ CSV', '3 rows'],
    ['JSON ↔ XML', 'Converted'],
    ['HTML Entities', 'Plain text only'],
    ['Regex Playground', '3 matches'],
    ['Text Comparison', '1 modified'],
    ['Case Converter', '10 styles'],
    ['String Manipulation', 'bytes'],
    ['JSONPath Tester', '2 results'],
    ['JSON Schema Validator', 'Valid document'],
    ['Markdown Editor', 'Live preview'],
    ['Unix Timestamp Converter', 'Nanoseconds'],
    ['Timezone Converter', 'locations'],
    ['Cron Expression Tester', 'Valid schedule'],
    ['Cron Expression Explainer', 'Valid schedule'],
    ['Color Converter', 'sRGB'],
    ['Color Palette Generator', 'colors'],
    ['Color Contrast Checker', 'WCAG'],
    ['Password Hashing', 'Argon2id · Password hash'],
    ['AES Encryption', 'Encrypted · Authenticated JWE'],
    ['ChaCha20 Encryption', 'Encrypted · Authenticated JWE'],
    ['Key Derivation', 'Key derived'],
    ['Digital Signature', 'Detached signature'],
    ['QR Code Generator', 'Correction M'],
  ]
  let step = 'send'
  setTimeout(() => {
    window.__TAURI_INTERNALS__.invoke('smoke_timeout', { step, tool: (samples[0]?.[0] ?? 'settings') + ' ' + (document.querySelector('.feedback')?.textContent ?? '').slice(0,100) })
  }, 45000)
  const timer = setInterval(() => {
    if (step === 'send') document.querySelector('nav [aria-label="Text Workspace"]')?.click()
    const send = document.querySelector('.panel-foot .primary')
    const shortcut = document.getElementById('global-shortcut')
    // Previous performance launches may have dismissed the example.
    if (step === 'send' && send?.disabled) {
      const input = document.querySelector('[aria-label="Input editor"]')
      if (input) {
        input.focus()
        document.execCommand('insertText', false, 'Project notes')
      }
    } else if (step === 'send' && send) {
      send.click()
      step = 'output'
    } else if (step === 'output' && document.querySelector('[aria-label="Output editor"]')?.textContent.includes('Project notes')) {
      step = 'next'
    } else if (step === 'next' && samples.length) {
      document.querySelector('nav [aria-label="' + samples[0][0] + '"]').click()
      step = 'sample'
    } else if (step === 'sample' && document.querySelector('h1')?.textContent === samples[0][0]) {
      const button = samples[0][0] === 'UUID Generator' ? send : document.querySelector('[title="Load example input"]')
      button.click()
      step = 'verify'
    } else if (step === 'verify' && document.querySelector('.feedback')?.textContent.includes(samples[0][1])) {
      if (samples[0][0] === 'Hash Generator') {
        const algorithm = document.querySelector('select[aria-label="Algorithm"]')
        algorithm.value = 'BLAKE3'
        algorithm.dispatchEvent(new Event('change', { bubbles: true }))
        step = 'blake'
        return
      }
      samples.shift()
      step = 'next'
    } else if (step === 'blake' && document.querySelector('[aria-label="Output editor"]')?.textContent.includes('6437b3ac38465133ffb63b75273a8db548c558465d79db03fd359c6cd5bd9d85')) {
      samples.shift()
      step = 'next'
    } else if (step === 'next' && !samples.length) {
      document.querySelector('[aria-label="Settings"]').click()
      step = 'license'
    } else if (step === 'license' && document.querySelector('.license-row')) {
      document.querySelector('.license-row').click()
      step = 'trial'
    } else if (step === 'trial' && document.querySelector('.license-state')?.textContent.includes('days left')) {
      document.querySelector('[role=dialog] [aria-label="Close"]').click()
      step = 'register'
    } else if (step === 'register' && shortcut && !shortcut.disabled) {
      if (!shortcut.checked) shortcut.click()
      step = 'unregister'
    } else if (step === 'unregister' && shortcut?.checked && !shortcut.disabled) {
      shortcut.click()
      step = 'finish'
    } else if (step === 'finish' && shortcut && !shortcut.disabled && !shortcut.checked) {
      clearInterval(timer)
      step = 'binary IPC'
      const invoke = window.__TAURI_INTERNALS__.invoke
      invoke('export_text', new Uint8Array([0, 127, 128, 255]), { headers: { 'x-export-name': 'decoded.bin' } })
        .then(ok => ok ? invoke('interface_verified') : invoke('smoke_timeout', { step, tool: 'export' }))
        .catch(() => invoke('smoke_timeout', { step, tool: 'export' }))
    }
  }, 100)
})()
