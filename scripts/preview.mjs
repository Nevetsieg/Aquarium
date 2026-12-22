import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
try{
const page=await browser.newPage({viewport:{width:Number(process.env.W||1500),height:Number(process.env.H||805)}})
page.on('console',m=>console.log(m.text().slice(0,1700)))
page.on('pageerror',console.error)
await page.goto(pathToFileURL('Aquarium.html').href+'?test')
console.log(await page.evaluate(()=>{let gl=document.querySelector('canvas').getContext('webgl2');return gl?.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}))
await page.waitForFunction(()=>window.aquarium?.stats.time>0,null,{timeout:60000})
await page.waitForTimeout(Number(process.env.WAIT||1600))
console.log(await page.evaluate(()=>aquarium.stats))
await page.screenshot({path:'output/previews/preview.jpg',quality:96,timeout:60000})
if(process.env.DETAIL){
for(const [x,y,f,name] of [[.28,.32,2.7,'fish'],[.65,.78,3,'reef']]){
await page.evaluate(([x,y,f])=>{aquarium.home();aquarium.focus(innerWidth*x,innerHeight*y,f)},[x,y,f])
await page.waitForTimeout(1080);await page.screenshot({path:'output/previews/'+name+'.jpg',quality:96})
}
}
}finally{await browser.close()}
