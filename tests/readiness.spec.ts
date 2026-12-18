import {test, expect} from '@playwright/test'

test('a malformed preference file cannot destroy the previous data',async ({page})=>{
  await page.addInitScript(()=>localStorage.setItem('toolbox.preferences','{truncated'))
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('temporary settings')
  await page.getByLabel('Switch theme',{exact:false}).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme','light')
  expect(await page.evaluate(()=>localStorage.getItem('toolbox.preferences'))).toBe('{truncated')
})

test('failed clipboard and invalid UTF-8 imports leave the draft intact',async ({page})=>{
  await page.addInitScript(()=>{ Object.defineProperty(navigator,'clipboard',{value:{
    readText:()=>Promise.reject(new Error('denied')), writeText:()=>Promise.reject(new Error('denied')),
  }}) })
  await page.goto('/')
  await page.locator('nav [aria-label="Text Workspace"]').click()
  const input=page.getByLabel('Input editor')
  await expect(input).toContainText('Project notes')
  await page.getByRole('button',{name:'Paste',exact:true}).click()
  await expect(page.getByRole('alert')).toContainText('Could not read')
  await page.locator('input[type=file]').setInputFiles({name:'invalid.txt',mimeType:'text/plain',buffer:Buffer.from([0xff,0xc0])})
  await expect(input).toContainText('Project notes')
  await page.getByRole('button',{name:'Send to output'}).click()
  await page.getByRole('button',{name:'Copy',exact:true}).last().click()
  await expect(page.getByRole('alert')).toContainText('Clipboard access failed')
})

test('keyboard command list and split controls support boundaries and reset',async({page},info)=>{
  await page.goto('/')
  await page.locator('.tile').first().waitFor()
  await page.screenshot({path:info.outputPath('catalog.png')})
  await page.keyboard.press('Control+k')
  const box=page.getByRole('combobox',{name:'Search commands'})
  await expect(box).toBeFocused()
  await box.press('End')
  await expect(page.getByRole('option',{selected:true})).toContainText('Keyboard shortcuts')
  await box.press('Home')
  await expect(box).toHaveAttribute('aria-activedescendant','command-0')
  await box.fill('Text Workspace')
  await box.press('Enter')
  const divider=page.getByRole('separator',{name:'Resize panels'})
  for(const [key,value] of [['End','75'],['Home','25'],['Enter','50']]){
    await divider.press(key)
    await expect(divider).toHaveAttribute('aria-valuenow',value)
  }
  await page.keyboard.press('Control+p')
  const search=page.getByLabel('Search tools')
  await search.fill('zzzzzzzzzz')
  await expect(page.locator('nav')).toContainText('No tools found')
  await search.press('Escape')
  await expect(search).toHaveValue('')
})

test('all catalog entries stay offline across navigation and wake',async({page,context,baseURL})=>{
  test.setTimeout(90000)
  const outside:string[]=[]
  await context.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(url.origin!==baseURL){outside.push(url.origin);return route.abort()}
    if(/^\/assets\/[\w.-]+$/.test(url.pathname))return route.fulfill({path:'dist'+url.pathname})
    return route.continue()
  })
  await page.goto('/')
  await page.locator('.tile').first().waitFor()
  await context.setOffline(true)
  const titles=await page.locator('.tile strong').allTextContents()
  expect(titles.length).toBeGreaterThanOrEqual(41)
  for(const name of titles){
    await page.locator('nav').getByRole('button',{name,exact:true}).click()
    await expect(page.locator('h1')).toHaveText(name)
    await expect(page.locator('.panels')).toBeVisible()
    await page.evaluate(()=>{
      for(const hidden of [true,false]){
        Object.defineProperty(document,'hidden',{configurable:true,value:hidden})
        document.dispatchEvent(new Event('visibilitychange'))
      }
    })
  }
  await page.locator('nav [aria-label="Home"]').click()
  await expect.poll(()=>page.workers().length).toBe(0)
  expect(outside).toEqual([])
})
