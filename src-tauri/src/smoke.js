(() => {
  // This build uses a separate app identifier and preference store.
  let step = 'send'
  const timer = setInterval(() => {
    const send = document.querySelector('.panel-foot .primary')
    const shortcut = document.getElementById('global-shortcut')
    if (step === 'send' && send && !send.disabled) {
      send.click()
      step = 'output'
    } else if (step === 'output' && document.querySelector('[aria-label="Output editor"]')?.textContent.includes('Project notes')) {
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
