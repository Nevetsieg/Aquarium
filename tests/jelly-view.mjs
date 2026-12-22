import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {existsSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const exe=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
const browser=await chromium.launch({executablePath:exe,headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']})
try{
  const page=await browser.newPage({viewport:{width:720,height:960}})
  const issues=[]
  page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
  page.on('pageerror',e=>issues.push(e.message))
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await page.goto(pathToFileURL('Aquarium.html').href+'?test')
  await page.waitForFunction(()=>window.aquarium&&['benthic','fishA','fishB','marine','reefAtlas','sandAlbedo','sandNormal'].every(k=>aquarium.uni[k].value.image?.width),null,{polling:100,timeout:60000})
  const frames=await page.evaluate(()=>{
    const a=window.aquarium,out=[],canvas=document.createElement('canvas')
    canvas.width=4*360;canvas.height=2*480
    const ctx=canvas.getContext('2d',{alpha:false})
    let tick=0
    const picks=[]
    for(const [i,t] of [15,58,136,208,296,390,507,726].entries()){
      while(tick<t){a.step();tick++}
      for(const plant of a.garden)plant.draw()
      const j=a.jellies[i===5?1:i===6?2:0],p=j.subject.fish.position
      const zoom=4.5/j.r
      Object.assign(a.actual,{zoom,yaw:0,pitch:0})
      a.manualCamera(0)
      a.setPose(p,zoom,0,0,0,.03)
      a.post.lens.aperture.value=.27
      a.post.lens.focal.value=-p.clone().applyMatrix4(a.camera.matrixWorldInverse).z
      if(i===7)a.uni.night.value=1
      a.renderScene()
      const hit=j.root.position.clone().project(a.camera)
      picks.push(a.pick((1+hit.x)*innerWidth/2,(1-hit.y)*innerHeight/2)?.kind)
      ctx.drawImage(a.renderer.domElement,i%4*360,Math.floor(i/4)*480,360,480)
      if(i===2||i===7)out.push(a.renderer.domElement.toDataURL('image/jpeg',.97).split(',')[1])
    }
    out.push(canvas.toDataURL('image/jpeg',.96).split(',')[1])
    return {out,picks}
  })
  for(const [i,file] of ['jelly-close','jelly-night','jelly-poses'].entries())writeFileSync('output/checks/'+file+'.jpg',Buffer.from(frames.out[i],'base64'))
  console.log(issues,frames.picks)
  assert.ok(frames.picks.filter(k=>k==='jelly').length>=6)
  assert.deepEqual(issues,[])
}finally{await browser.close()}
