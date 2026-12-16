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
    ['QR Code Generator', 'Correction M'],
  ]
  let step = 'send'
  const timer = setInterval(() => {
    if (step === 'send') document.querySelector('nav [aria-label="Text Workspace"]')?.click()
    const send = document.querySelector('.panel-foot .primary')
    const shortcut = document.getElementById('global-shortcut')
    if (step === 'send' && send && !send.disabled) {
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
      samples.shift()
      step = 'next'
    } else if (step === 'next' && !samples.length) {
      document.querySelector('[aria-label="Settings"]').click()
      step = 'register'
    } else if (step === 'register' && shortcut && !shortcut.disabled) {
      if (!shortcut.checked) shortcut.click()
      step = 'unregister'
    } else if (step === 'unregister' && shortcut?.checked && !shortcut.disabled) {
      shortcut.click()
      step = 'finish'
    } else if (step === 'finish' && shortcut && !shortcut.disabled && !shortcut.checked) {
      clearInterval(timer)
      window.__TAURI_INTERNALS__.invoke('interface_verified')
    }
  }, 100)
})()
