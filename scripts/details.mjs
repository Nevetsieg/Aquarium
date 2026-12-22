// Inspect the exact offline renderer at repeatable biological phases.
import {chromium} from 'playwright-core'
import {existsSync,writeFileSync,mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
const executablePath=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
const browser=await chromium.launch({executablePath,headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']})
try{
  const page=await browser.newPage({viewport:{width:1680,height:945}})
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(-800))})
  page.on('pageerror',console.error)
  await page.goto(pathToFileURL('Aquarium.html').href+'?test')
  await page.waitForFunction(()=>window.aquarium&&['benthic','fishA','fishB','marine','reefAtlas','sandAlbedo','sandNormal'].every(k=>aquarium.uni[k].value.image?.width),null,{polling:100,timeout:60000})
  const frames=await page.evaluate(()=>{
    const a=window.aquarium,images={}
    function frame(name,p,zoom,yaw,pitch,dx=0,dy=0,aperture=.61){
      Object.assign(a.actual,{zoom,yaw,pitch})
      a.manualCamera(0)
      a.setPose(p,zoom,yaw,pitch,dx,dy)
      a.post.lens.aperture.value=aperture
      a.post.lens.focal.value=-p.clone().applyMatrix4(a.camera.matrixWorldInverse).z
      a.renderScene()
      images[name]=a.renderer.domElement.toDataURL('image/jpeg',.965).split(',')[1]
    }
    const p=(x,y,z)=>a.focusPoint.clone().set(x,y,z)
    function advance(n){for(let i=0;i<n;i++)a.step();for(const plant of a.garden)plant.draw()}
    advance(58)
    frame('aquarium-day',p(0,4.57,1.5),1,0,0)
    frame('reef-channel',p(.16,1.65,-1),2.72,-.1,.086,0,0,.24)
    frame('moray-profile',a.moray.head,9.3,-.068,.022,-.29,0,.69)
    frame('anemone-family',p(3,1.39,1.91),6.12,.069,.089,0,0,.75)
    frame('shell-bed',p(2.71,.265,2.28),10.48,-.035,.162,0,0,.23)
    frame('shell-detail',p(-1.81,.259,1.31),22.39,.058,.19,0,0,.21)
    const jelly=a.jellies[0]
    frame('jellyfish',jelly.subject.fish.position,3.83,-.058,.061,0,.03,.24)
    frame('jelly-bell',jelly.root.position,9.12,-.063,.052,0,-.055,.23)
    frame('sand-32x',p(.69,a.ground(.69,1.08),1.08),32,.08,.09,0,0,.16)
    frame('reef-crab',a.critters[0].root.position,8.35,-.118,.085,0,.092,.66)
    frame('blue-shrimp',a.critters[3].root.position,18.55,.032,.078,.024,.016,.92)
    advance(128)
    frame('moray-32x',a.moray.head,32,.076,.008,.03,0,.42)
    frame('coral-32x',a.macro[8].fish.position,32,.057,.043,0,0,.62)
    return images
  })
  mkdirSync('output/previews',{recursive:true})
  for(const [name,data] of Object.entries(frames))writeFileSync('output/previews/'+name+'.jpg',Buffer.from(data,'base64'))
  console.log(Object.keys(frames))
}finally{await browser.close()}
