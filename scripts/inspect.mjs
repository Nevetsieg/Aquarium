import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:1250,height:725}})
page.on('console',m=>{if(m.type()!=='log')console.log(m.text().slice(0,1000))})
page.on('pageerror',console.error)
await page.goto(pathToFileURL('Aquarium.html').href+'?test')
await page.waitForFunction(()=>window.aquarium?.stats.time>.86,null,{timeout:35000})
await page.evaluate(()=>{aquarium.toggle();document.querySelector('#dof').value=0;document.querySelector('#dof').dispatchEvent(new Event('input'))})
const choices=process.argv.slice(2)
for(const name of choices){
await page.evaluate(name=>{
const a=aquarium,points={crab:a.critters[0].root.position,shrimp:a.critters[3].root.position,coral:a.garden[0].obj.position,fish:a.fish.list[0].fish.position,eel:a.moray?.head,slug:a.slugs?.[0].root.position}
if(name.match(/^p[0-9]+$/)){
  a.observe(a.macro[+name.slice(1)])
  document.body.classList.remove('active')
  return
}
const p=points[name]||a.critters[0].root.position.clone().set(0,4.57,1.5)
a.home()
const z=name==='all'?1:name==='fish'?4:7
a.focus(innerWidth/2+p.x*innerWidth/22.447,innerHeight/2+(4.57-p.y)*innerWidth/22.447,z)
},name)
await page.waitForTimeout(1020)
console.log(name,await page.evaluate(()=>{const a=aquarium;return [a.stats.zoom,a.stats.triangles,a.stats.fps,a.polyps.total]}))
await page.screenshot({path:'output/checks/inspect-'+name+'.jpg',quality:94})
}
}finally{await browser.close()}
