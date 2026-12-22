import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']})
try{
const page=await browser.newPage({viewport:{width:1920,height:1080}})
page.on('console',m=>{if(m.type()!=='log')console.log(m.text().slice(0,800))})
page.on('pageerror',console.error)
await page.goto(pathToFileURL('Aquarium.html').href+'?test')
await page.waitForFunction(()=>window.aquarium?.stats.time>1.3,null,{timeout:35000})
const info=await page.evaluate(async()=>{
  const a=aquarium,times={},start=performance.now(),frames=[]
  function trace(name,o,key){
    const base=o[key]
    o[key]=function(...args){
      const s=performance.now(),result=base.apply(this,args)
      const elapsed=performance.now()-s
      if(!times[name])times[name]=[]
      times[name].push(elapsed)
      return result
    }
  }
  trace('water',a.water,'step');trace('shoal',a.fish,'move')
  trace('soft+anemone',a.soft,'step')
  for(const [i,g] of a.garden.entries()){
    trace('anemone step'+i,g,'step')
    trace('anemone draw'+i,g,'draw')
  }
  for(const [i,j] of a.jellies.entries()){
    trace('jelly step'+i,j,'move')
    trace('jelly bones'+i,j,'prepare')
  }
  trace('post',a.post,'render')
  trace('webgl',a.renderer,'render')
  let last=start
  while(last-start<6500){
    const now=await new Promise(requestAnimationFrame)
    frames.push(now-last);last=now
  }
  times.frame=frames
  for(const [key,d] of Object.entries(times)){
    d.sort((a,b)=>a-b)
    times[key]=[d.length,d.reduce((s,n)=>s+n,0)/d.length,d[Math.floor(d.length*.95)],d.at(-1)]
  }
  return {times,stats:a.stats}
})
console.table(info.times);console.log(info.stats)
}finally{await browser.close()}
