(() => {
  const timer = setInterval(() => {
    const button = document.querySelector('button')
    const status = document.querySelector('[role="status"]')
    if (!button || !status) return
    if (button.textContent.trim() === 'Check interface') {
      button.click()
    } else if (status.textContent === 'Interface check passed.') {
      clearInterval(timer)
      window.__TAURI_INTERNALS__.invoke('interface_verified')
    }
  }, 100)
})()
