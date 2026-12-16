// Synthetic actions. Measure event dispatch through the next rendering opportunity.
(async () => {
  const invoke = window.__TAURI_INTERNALS__.invoke
  const report = event => invoke('measure', { event })
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
  const wait = async condition => {
    const start = performance.now()
    while (!condition()) {
      if (performance.now() - start > 10000) throw new Error('render timeout ' + (find('h1')?.textContent ?? 'Home'))
      await frame()
    }
  }
  const find = selector => document.querySelector(selector)
  await wait(() => find('.tile'))
  await frame()
  await report('home')
  await new Promise(resolve => setTimeout(resolve, 16000))
  await report('minimize')
  await frame()
  const samples = {}
  async function time(name, action, ready) {
    const start = performance.now()
    action()
    await frame()
    await wait(ready)
    ;(samples[name] ??= []).push(Math.round(performance.now() - start))
  }
  const search = find('input[aria-label="Search tools"]')
  for (const term of ['jsn', '', 'jwt', '', 'regex', '', 'uuid', '']) {
    await time('search', () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(search, term)
      search.dispatchEvent(new Event('input', { bubbles: true }))
    }, () => term ? find('nav h3')?.textContent === 'Search results' : find('nav [aria-label="Home"]'))
  }
  const titles = [...document.querySelectorAll('.tile strong')].map(node => node.textContent)
  for (const name of ['load', 'switch']) {
    for (const title of titles) {
      await time(name, () => find('nav [aria-label="' + title + '"]').click(),
        () => find('h1').textContent === title && find('.panels'))
    }
  }
  find('nav [aria-label="Text Workspace"]').click()
  await wait(() => find('[aria-label="Input editor"]'))
  // Reset the example so every launch starts with the same document.
  find('[aria-label="Clear input"]').click()
  await wait(() => find('[aria-label="Clear input"]').disabled)
  const editor = find('[aria-label="Input editor"]')
  editor.focus()
  for (const key of 'benchmark') {
    const before = find('.panel-foot').textContent
    await time('type', () => document.execCommand('insertText', false, key), () => find('.panel-foot').textContent !== before)
  }
  const duration = await report('duration')
  if (duration) {
    await report('stress')
    const deadline = performance.now() + duration * 1000
    let cycles = 0
    do {
      for (const title of titles) {
        find('nav [aria-label="' + title + '"]').click()
        await wait(() => find('h1').textContent === title && find('.panels'))
        find('[title="Load example input"]').click()
        await frame()
        await wait(() => !/Processing|Waiting for input/.test(find('.feedback').textContent))
        if (find('.feedback.invalid')) throw new Error('sample error')
      }
      find('nav [aria-label="Home"]').click()
      await wait(() => find('.tile'))
      cycles++
    } while (performance.now() < deadline)
    samples.cycles = cycles
  }
  await report(JSON.stringify(samples))
  await invoke('interface_verified')
})().catch(async err => {
  const invoke = window.__TAURI_INTERNALS__.invoke
  await invoke('measure', { event: 'failed: ' + err.message })
  await invoke('smoke_timeout', {step:'performance', tool:'render'})
})
