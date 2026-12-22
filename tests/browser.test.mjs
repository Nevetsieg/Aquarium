import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
const executablePath=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
const browser=await chromium.launch({executablePath,headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
const issues=[]
try{
  const page=await browser.newPage({viewport:{width:1920,height:1080}})
  page.on('console',m=>{if(['warning','error'].includes(m.type()))issues.push(m.text())})
  page.on('pageerror',e=>{issues.push(e.message);console.error(e.message)})
  page.on('request',req=>{if(!req.url().startsWith('file:'))issues.push(req.url())})
  const js=(f,arg)=>page.evaluate(f,arg),wait=ms=>page.waitForTimeout(ms)
  const until=(f,arg)=>page.waitForFunction(f,arg,{timeout:15000})
  const stats=()=>js(()=>aquarium.stats)
  const capture=async(name,withControls=false)=>{
    if(!withControls)await js(()=>{document.body.classList.remove('active');document.querySelector('#settings').style.visibility='hidden';document.querySelector('#dock').style.visibility='hidden'})
    await wait(480)
    await page.screenshot({path:'output/previews/'+name+'.jpg',quality:96})
    await js(()=>{document.querySelector('#settings').style.visibility='';document.querySelector('#dock').style.visibility='';document.body.classList.add('active')})
  }
  async function button(selector){
    await js(()=>window.dispatchEvent(new PointerEvent('pointermove')))
    await wait(60)
    await page.locator(selector).click({timeout:8000})
  }
  async function macro(i){
    await button('#macro')
    await button('#atlas button[data-index="'+i+'"]')
    await until(i=>aquarium.stats.tracking===aquarium.macro[i].fish.name&&Math.abs(aquarium.actual.zoom-aquarium.desired.zoom)<.001&&Math.abs(aquarium.actual.cx-aquarium.desired.cx)<.0002&&Math.abs(aquarium.actual.cy-aquarium.desired.cy)<.0003,i)
  }
  const mouse=page.mouse
  async function drag(button,x,y,dx,dy){
    await mouse.move(x,y);await mouse.down({button})
    await mouse.move(x+dx,y+dy,{steps:5});await mouse.up({button})
    await wait(520)
  }
  // Scan in screen space, using the same occlusion and triangle tests as a real click.
  async function find(name){
    return js(name=>{
      const a=aquarium
      for(const r of [0,.025,.048,.075,.105,.15,.23,.31,.375]){
        for(let i=0;i<=(r?13:0);i++){
          const x=Math.round(innerWidth*.5+innerHeight*r*Math.cos(i*.48))
          const y=Math.round(innerHeight*(.5+r*Math.sin(i*.48)))
          const h=a.pick(x,y)
          if(h&&(h.fish.name===name||h.kind===name))return {x,y,arm:h.arm,name:h.fish.name}
        }
      }
      return null
    },name)
  }
  const focusFish=()=>js(()=>{
    const a=aquarium,p=a.fish.list[0].fish.position.clone().project(a.camera)
    return [(1+p.x)*innerWidth*.5,(1-p.y)*innerHeight*.5]
  })
  await page.goto(pathToFileURL('Aquarium.html').href+'?test')
  await page.waitForFunction(()=>window.aquarium?.stats.time>.59,null,{timeout:90000})
  console.log(await js(()=>{const gl=aquarium.renderer.getContext();return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}))
  await capture('aquarium-day')
  const info=await js(async()=>{
    const samples=[],t0=performance.now()
    let last=t0
    while(last-t0<4000){
      const now=await new Promise(requestAnimationFrame)
      samples.push(now-last);last=now
    }
    samples.sort((a,b)=>a-b)
    const {water,waves,fish,garden,polyps,scene,soft}=aquarium
    return {fps:samples.length*1000/(last-t0),p95:samples[Math.floor(.95*samples.length)],frames:samples.length,
      fish:fish.list.length,species:new Set(fish.list.map(a=>a.k)).size,
      tentacles:garden.reduce((s,a)=>s+a.paths.length,0),wave:Math.max(...waves.height),div:water.divergence(),
      polyps:polyps.total,clearance:soft.stats.clearance,particles:scene.getObjectByName('浮游微粒').geometry.attributes.position.count,
      bubbles:scene.getObjectByName('微气泡').geometry.attributes.position.count,
      visibleText:document.body.innerText.trim(),names:[...document.querySelectorAll('button,a,input')].every(b=>b.hasAttribute('aria-label'))}
  })
  console.log(info)
  assert.equal(info.fish,34)
  assert.ok(info.div<.1&&info.wave>0&&info.polyps>90000&&info.clearance.contacts>0&&info.particles>3000&&info.bubbles>=330)
  assert.ok(!info.visibleText&&info.names)
  const light=await js(async()=>{
    const a=aquarium,rt=a.sunlight.rt,gl=a.renderer
    const read=()=>{
      const pixels=new Uint8Array(192*96*4)
      gl.readRenderTargetPixels(rt,688,260,192,96,pixels)
      return pixels
    }
    const before=read()
    await new Promise(resolve=>setTimeout(resolve,300))
    const after=read()
    return [0,1,2].map(channel=>{
      const energy=before.filter((_,i)=>i%4===channel)
      const change=energy.reduce((s,n,i)=>s+Math.abs(after[i*4+channel]-n),0)/energy.length
      return {mean:energy.reduce((s,n)=>s+n,0)/energy.length,peak:Math.max(...energy),change}
    })
  })
  console.log('Refracted light',light)
  assert.ok(light.every(a=>a.mean>18&&a.mean<45&&a.peak>a.mean*1.65&&a.change>1))
  await page.keyboard.press('Space')
  const time=(await stats()).time
  await wait(280)
  assert.equal(time,(await stats()).time)
  const pos=await focusFish()
  await mouse.dblclick(...pos)
  await until(()=>aquarium.stats.zoom>2)
  await wait(850)
  const tracking=await stats()
  console.log('tracking',tracking)
  assert.equal(tracking.tracking,'蓝吊');assert.ok(tracking.focusBone)
  assert.equal(await js(()=>aquarium.fish.list[0].flee),0)
  await capture('tracking')
  await drag('left',800,510,91,46)
  let rot=await stats()
  assert.ok(Math.abs(rot.yaw)>.08&&Math.abs(rot.pitch)>.04&&!rot.tracking&&!rot.focusBone)
  await capture('camera-angle')
  await drag('middle',800,520,122,34)
  assert.ok(Math.abs(rot.cx-(await stats()).cx)>.13)
  await button('#reset')
  await until(()=>aquarium.stats.zoom===1)
  await mouse.click(...await focusFish())
  await wait(570)
  assert.ok(!(await stats()).tracking&&await js(()=>aquarium.fish.list[0].flee>2))
  const next=await focusFish()
  await mouse.click(next[0]+22,next[1]-16,{button:'right'})
  assert.equal(await js(()=>aquarium.attention.grain.count),12)
  await button('#settings')
  await capture('settings',true)
  await button('#quality button[data-level="0"]')
  assert.equal(await js(()=>aquarium.renderer.domElement.width),1306)
  await button('#precision button[data-level="2"]')
  assert.equal((await stats()).precision,2)
  await button('#precision button[data-level="0"]')
  assert.equal((await stats()).precision,0)
  await button('#precision button[data-level="1"]')
  await button('#quality button[data-level="1"]')
  await page.locator('#power').press('End')
  assert.equal(await js(()=>aquarium.water.power),2)
  await page.locator('#power').press('Home')
  assert.equal(await js(()=>aquarium.water.power),0)
  await js(()=>{const e=document.querySelector('#power');e.value='1';e.dispatchEvent(new Event('input'))})
  await page.locator('#dof').press('End')
  assert.equal(await js(()=>aquarium.post.lens.aperture.value),2)
  await page.locator('#dof').press('Home')
  assert.equal(await js(()=>aquarium.post.lens.aperture.value),0)
  await js(()=>{const e=document.querySelector('#dof');e.value='.55';e.dispatchEvent(new Event('input'))})
  await button('#trace');await button('#settings')
  assert.ok(await js(()=>aquarium.lines.obj.visible))
  await capture('water-flow')
  await page.keyboard.press('v')
  assert.ok(!await js(()=>aquarium.lines.obj.visible))
  await button('#night')
  await wait(260)
  const dim=await js(()=>aquarium.uni.night.value)
  assert.ok(dim>.07&&dim<.95)
  await until(()=>aquarium.uni.night.value>.99)
  await capture('aquarium-blue')
  await button('#night')
  await until(()=>aquarium.uni.night.value<.008)
  await mouse.move(1163,578);await mouse.wheel(0,-920)
  await wait(110)
  assert.ok((await stats()).zoom>1&&(await stats()).zoom<3)
  await wait(890)
  assert.ok((await stats()).zoom>2.91)
  await mouse.wheel(0,-4800)
  await until(()=>aquarium.stats.zoom>31.99)
  assert.ok(await js(()=>aquarium.dust.o.visible&&aquarium.dust.count>=17000))
  assert.ok(await js(()=>['sandAlbedo','sandNormal'].every(k=>{const tex=aquarium.uni[k].value;return tex.image.width===4096&&tex.image.height===4096&&tex.wrapS===1000&&tex.wrapT===1000})))
  await button('#reset')
  await until(()=>aquarium.stats.zoom===1)
  // Focus the front reef, then an open area on the rear at the new 12-unit depth.
  const back=await js(()=>{
    const a=aquarium
    for(const y of [.68,.63,.61,.57,.72])for(const x of [.46,.29,.72,.68,.38,.55,.49,.59]){
      const p=a.post.pick(x,y)
      if(p&&Math.abs(p.z+9.01)<.03)return [x*innerWidth,(1-y)*innerHeight]
    }
  })
  assert.ok(back)
  await page.keyboard.down('Shift')
  await mouse.click(...back)
  await page.keyboard.up('Shift')
  await wait(350)
  const focus=await js(()=>[aquarium.focusPoint.z,aquarium.post.lens.focal.value])
  assert.ok(Math.abs(focus[0]+9.01)<.05&&focus[1]>29)
  await button('#macro')
  await capture('subjects',true)
  await button('#macro')
  const macroNames=['moray','crab','shrimp','sea-cucumber','anemone','seafan','zoanthid','acro','fan-polyp','brain','montipora','star','jellyfish']
  for(const [i,name] of macroNames.entries()){
    await macro(i)
    const result=await stats()
    assert.ok(result.tracking&&result.zoom>3.1)
    if(i>=6&&i<=10)assert.ok(result.zoom>15.99)
    console.log('macro',name,result.tracking,result.zoom)
    await capture('macro-'+name)
    if(i===12){
      const center=await js(()=>{
        const j=aquarium.jellies[0],p=j.root.position.clone().project(aquarium.camera)
        return [(1+p.x)*innerWidth/2,(1-p.y)*innerHeight/2]
      })
      assert.equal(await js(xy=>aquarium.pick(...xy)?.kind,center),'jelly')
      await mouse.click(...center)
      await wait(480)
      assert.ok(await js(()=>aquarium.jellies[0].alarm>.5))
      await mouse.dblclick(...center)
      await wait(490)
      assert.equal((await stats()).tracking,'蓝水母')
    }
    if([0,1,2,3,4,6,11].includes(i)){
      const mode=['bottom','bottom','bottom','bottom','anemone',null,'coral'][i]||'star'
      const hit=await find(mode)
      console.log('picked',mode,hit)
      assert.ok(hit,name+' must be visible')
      if(i===4){
        await mouse.move(hit.x-38,hit.y)
        await mouse.move(hit.x,hit.y,{steps:5});await wait(100)
        assert.ok(await js(()=>aquarium.garden[0].brush.life>0))
      }
      await mouse.click(hit.x,hit.y)
      await wait(480)
      const status=await js(()=>{
        const a=aquarium
        return [a.moray.at,a.critters[0].alarm,a.critters[3].alarm,0,a.garden[0].brush.life,0,
          a.soft.colonies.filter(c=>c.nodes.some(n=>n.signal>.2)).length,0,0,0,0,a.stars[1].arm]
      })
      if(i===11)assert.equal(status[i],hit.arm)
      else if(i!==3)assert.ok(status[i]>0,name+' was not disturbed')
      if(i===6){
        await js(()=>{const a=aquarium;for(let i=0;i<25;i++)a.soft.step(1/30)})
        assert.ok(await js(()=>aquarium.soft.colonies.some(c=>c.nodes.some(n=>n.alarm>.8))))
        await capture('macro-zoanthid-closed')
      }
      if(i===11){
        await mouse.click(hit.x,hit.y);await wait(465);await mouse.click(hit.x,hit.y);await wait(460)
        assert.ok(await js(()=>aquarium.stars[1].falling))
      }
      if(i===2){
        await mouse.dblclick(hit.x,hit.y)
        await wait(670)
        assert.ok((await stats()).tracking==='蓝晶虾')
        await mouse.wheel(0,-95);await wait(185)
        assert.equal((await stats()).tracking,null)
      }
    }
  }
  await button('#reset')
  await until(()=>aquarium.stats.zoom===1)
  await button('#demo')
  await until(()=>aquarium.stats.elapsed>.48)
  await button('#demo')
  const t=(await stats()).elapsed
  await wait(240)
  assert.equal((await stats()).elapsed,t)
  await button('#demo')
  await wait(460)
  assert.ok((await stats()).elapsed>t)
  await button('#stop')
  assert.ok(!(await stats()).playing)
  await button('#movie')
  await until(()=>aquarium.stats.exporting&&aquarium.stats.exportProgress>0)
  await button('#stop')
  await until(()=>!aquarium.stats.exporting)
  assert.ok(!(await stats()).exportError&&(await stats()).exportProgress<.94)
  await page.setViewportSize({width:1280,height:720})
  await until(()=>aquarium.renderer.domElement.width===1280)
  await button('#pause')
  await until(()=>!aquarium.stats.paused)
  await capture('toolbar',true)
  await page.setViewportSize({width:390,height:844})
  await button('#settings')
  await capture('mobile-settings',true)
  const overlap=await js(()=>document.querySelector('#dock').getBoundingClientRect().right>document.querySelector('#settings').getBoundingClientRect().x)
  assert.equal(overlap,false)
  console.log('browser issues',issues.map(t=>t.slice(0,320)))
  assert.equal(issues.length,0)
}finally{await browser.close()}
