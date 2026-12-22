// Bootstrap the scene from the previous bundle, then frame real, posed
// models for the icon buttons. No network requests or stock photos.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
const executablePath=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
mkdirSync('assets/icons',{recursive:true})
const browser=await chromium.launch({executablePath,headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']})
try{
  const page=await browser.newPage({viewport:{width:864,height:864}})
  page.on('pageerror',console.error)
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await page.goto(pathToFileURL('Aquarium.html').href+'?test')
  await page.waitForFunction(()=>window.aquarium&&['benthic','fishA','fishB','marine','reefAtlas'].every(k=>aquarium.uni[k].value.image?.width),null,{polling:100,timeout:60000})
  const frames=await page.evaluate(onlyJelly=>{
    const a=window.aquarium
    const lens=a.post.lens,v=a.focusPoint.clone()
    const result=[]
    const views=[
      [13,.061,.041,-.146,-.065],
      [12.5,-.107,.088,0,.012],
      [20,.07,.084,.013,.04],
      [11.5,.05,.083,.012,.042],
      [7.89,-.06,.062,.032,.17],
      [5.82,.18,.023,-.01,-.11],
      [16,.046,.069,-.04,0],
      [14,.013,.049,0,0],
      [27,-.128,.061,.06,.094],
      [16,.013,.024,0,0],
      [11,-.016,.055,-.05,-.08],
      [11,-.051,.045,0,0]
    ]
    const thumb=document.createElement('canvas')
    thumb.width=thumb.height=160
    const ctx=thumb.getContext('2d',{alpha:false})
    ctx.imageSmoothingQuality='high'
    for(let i=0;!onlyJelly&&i<views.length;i++){
      const target=a.macro[i].fish.position
      for(let j=0;j<(i===0?37:i===2?205:i===11?780:6);j++)a.step()
      for(const plant of a.garden)plant.draw()
      a.setPose(target,...views[i])
      lens.aperture.value=.56
      lens.focal.value=-v.copy(target).applyMatrix4(a.camera.matrixWorldInverse).z
      a.renderScene()
      const crop=[.91,.86,.61,.84,.9,1,.6,.77,.9,.95,.75,.93][i]*864
      const y=Math.min(864-crop,(864-crop)/2+[0,34,0,57,0,0,-13,-6,0,0,22,0][i])
      ctx.drawImage(a.renderer.domElement,(864-crop)*.5,y,crop,crop,0,0,160,160)
      result.push(thumb.toDataURL('image/jpeg',.91).split(',')[1])
    }
    for(let i=0;i<38;i++)a.step()
    const center=a.jellies[0].root.position.clone()
    center.y-=.81
    a.setPose(center,8.35,-.044,.031)
    lens.aperture.value=.35
    lens.focal.value=-v.copy(center).applyMatrix4(a.camera.matrixWorldInverse).z
    a.renderScene()
    thumb.width=160;thumb.height=336
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(a.renderer.domElement,232,12,400,840,0,0,160,336)
    result.push(thumb.toDataURL('image/jpeg',.95).split(',')[1])
    return result
  },process.argv.includes('--jelly'))
  for(const [i,b] of frames.entries())writeFileSync('assets/icons/'+(frames.length===1?12:i)+'.jpg',Buffer.from(b,'base64'))
  console.log('Macro thumbnails',frames.length)
}finally{await browser.close()}
