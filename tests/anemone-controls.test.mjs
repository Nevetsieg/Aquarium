import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {anemoneDefaults} from '../src/anemone.js'
const executablePath=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
const browser=await chromium.launch({executablePath,headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']})
try{
  const page=await browser.newPage({viewport:{width:1500,height:844}})
  const issues=[]
  page.on('pageerror',e=>issues.push(e.message))
  page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
  const url=pathToFileURL('Aquarium.html').href+'?test'
  const ready=async()=>{
    await page.waitForFunction(()=>window.aquarium?.stats.time>.32,null,{timeout:60000})
    await page.click('#settings')
    await page.waitForSelector('#tentacles input')
  }
  async function check(values){
    const state=await page.evaluate(()=>({
      values:aquarium.garden.map(g=>g.motion),
      panel:!document.querySelector('#options').hidden,
      text:document.querySelector('#options').innerText.trim(),
      soft:document.querySelector('#softness').valueAsNumber,
      sway:document.querySelector('#sway').valueAsNumber,
      power:aquarium.water.power
    }))
    assert.deepEqual(state.values,[values,values,values])
    assert.ok(state.panel&&!state.text&&state.power===1)
    assert.equal(state.soft,values.softness)
    assert.equal(state.sway,values.sway)
  }
  await page.goto(url)
  await ready()
  await check(anemoneDefaults)
  await page.click('#view-anemone')
  await page.waitForFunction(()=>aquarium.stats.tracking==='海葵'&&aquarium.stats.zoom>3.85)
  await page.waitForTimeout(420)
  await page.screenshot({path:'output/previews/anemone-settings.jpg',quality:94})
  const range=page.locator('#softness'),sway=page.locator('#sway')
  await range.press('End')
  await sway.press('Home')
  await check({softness:100,sway:0})
  const box=await sway.boundingBox()
  await page.mouse.move(box.x+6,box.y+box.height/2)
  await page.mouse.down()
  await page.mouse.move(box.x+box.width-1,box.y+box.height/2,{steps:10})
  await page.mouse.up()
  await check({softness:100,sway:100})
  await page.click('#view-anemone')
  assert.equal(await page.evaluate(()=>aquarium.stats.tracking),null)
  await page.reload()
  await ready()
  await check({softness:100,sway:100})
  await page.click('#reset-anemone')
  await check(anemoneDefaults)
  assert.ok(await page.locator('#reset-anemone').isDisabled())
  for(const [width,height] of [[390,844],[844,390],[568,320]]){
    await page.setViewportSize({width,height})
    await page.waitForTimeout(350)
    const b=await page.locator('#options').boundingBox()
    assert.ok(b.y>=0&&b.x>=0&&b.x+b.width<=width&&b.y+b.height<=height)
    await sway.press('Home')
    await check({...anemoneDefaults,sway:0})
    await page.click('#reset-anemone')
    if(width===390){
      assert.ok(b.y>height/2+width*.24,'settings cover the reef on portrait phones')
      await page.screenshot({path:'output/previews/mobile-settings.jpg',quality:94})
      await page.click('#view-anemone')
      await page.waitForFunction(()=>aquarium.stats.zoom>3.85)
      await page.screenshot({path:'output/checks/mobile-anemone.jpg',quality:92})
      await page.click('#view-anemone')
    }
  }
  assert.deepEqual(issues,[])
  console.log('Anemone focus, sliders, storage, reset and compact layout passed')
}finally{await browser.close()}
