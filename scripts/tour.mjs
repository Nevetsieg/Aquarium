// Drive the viewer's actual offline MP4 pathway. No screenshots, external
// frame capture, recompression or sound track are involved.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {existsSync,mkdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const rough=process.argv.includes('--preview'),smoke=process.argv.includes('--smoke')
const reef=process.argv.includes('--reef')
const jelly=process.argv.includes('--jelly')
const name=jelly?'video/Blue-jellyfish':reef?'video/Reef-closeup':smoke?'checks/export-test':rough?'checks/tour-check':'video/Aquarium-tour'
const output='output/'+name+'.mp4'
const exe=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
mkdirSync('output/'+name.split('/')[0],{recursive:true})
const browser=await chromium.launch({executablePath:exe,headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--disable-background-timer-throttling']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720},acceptDownloads:true})
  const issues=[]
  page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
  page.on('pageerror',e=>issues.push(e.message))
  await page.goto(pathToFileURL('Aquarium.html').href+'?test')
  await page.waitForFunction(()=>window.aquarium?.stats.time>.38,null,{timeout:90000})
  const data=await page.evaluate(()=>{
    const a=window.aquarium
    if(!a.stats.paused)a.toggle()
    document.body.classList.add('active')
    return {duration:a.duration,webcodecs:!!window.VideoEncoder,stats:a.stats}
  })
  console.log(data)
  assert.ok(data.webcodecs)
  const download=page.waitForEvent('download',{timeout:900000})
  download.catch(()=>{})
  // A repeatable close inspection of the bed and tentacle motion. Keep
  // the camera stationary for the final seven seconds to isolate drift.
  if(reef)await page.evaluate(()=>{
    const a=window.aquarium
    const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
    a.tour.at=t=>{
      const enter=ease((t-.35)/3.3),rise=ease((t-5.8)/2.2)
      const target=a.focusPoint.clone().set(.18+2.53*enter+.29*rise,1.58-1.32*enter+1.12*rise,-.83+3.11*enter-.39*rise)
      const yaw=-.095+.06*enter+.104*rise,pitch=.086+.067*enter-.064*rise
      const zoom=3.12+7.61*enter-4.61*rise
      const cx=target.x-(target.z-1.5)*Math.tan(yaw)
      const cy=target.y-(target.z-1.5)*Math.tan(pitch)/Math.cos(yaw)
      return {pose:{cx,cy,zoom,yaw,pitch},target,aperture:.23+.41*rise}
    }
  })
  if(jelly)await page.evaluate(()=>{
    const a=window.aquarium,j=a.jellies[0]
    a.tour.at=t=>{
      const e=.5-.5*Math.cos(Math.PI*Math.min(1,t/7.6))
      const target=j.subject.fish.position.clone()
      const yaw=-.09+.18*e,pitch=.018
      const zoom=3.43+.58*e
      const cx=target.x-(target.z-1.5)*Math.tan(yaw)
      const cy=target.y-(target.z-1.5)*Math.tan(pitch)/Math.cos(yaw)
      const blue=Math.max(0,Math.min(1,(t-8.6)/1.8))
      a.uni.night.value=blue*blue*(3-2*blue)
      return {pose:{cx,cy,zoom,yaw,pitch},target,aperture:.39}
    }
  })
  const opts=jelly?{seconds:14,height:1080,fps:30}:reef?{seconds:15,height:1080,fps:30}:smoke?{seconds:1.6,height:720,fps:30}:rough?{height:540,fps:5}:null
  if(opts)await page.evaluate(opts=>{window.movieTask=aquarium.exportDemo(opts)},opts)
  else await page.locator('#movie').click()
  let block=-1
  for(;;){
    if(issues.length)throw Error(issues[0])
    const info=await page.evaluate(()=>aquarium.stats)
    if(info.exportError)throw Error(info.exportError)
    const p=Math.floor(info.exportProgress*20)
    if(p!==block){block=p;console.log('Export '+p*5+'%')}
    if(!info.exporting)break
    await page.waitForTimeout(500)
  }
  await (await download).saveAs(output)
  const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v','-show_entries','stream=codec_name,width,height,nb_frames,duration,pix_fmt,avg_frame_rate','-of','json',output],{windowsHide:true})).streams[0]
  console.log(output,probe)
  assert.equal(probe.codec_name,'h264')
  assert.equal(probe.height,opts?.height||1080)
  assert.equal(Number(probe.nb_frames),(opts?.fps||30)*(opts?.seconds||data.duration))
  assert.ok(Math.abs(Number(probe.duration)-(opts?.seconds||data.duration))<.001)
  execFileSync('ffmpeg',['-v','error','-xerror','-i',output,'-f','null','-'],{windowsHide:true})
}finally{await browser.close()}
