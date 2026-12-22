import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const embedded=Object.fromEntries(['marine','fish','shoal','benthic','reef'].map(key=>[key,'data:image/png;base64,'+readFileSync('assets/textures/'+key+'.png').toString('base64')]))
for(const key of ['albedo','normal'])embedded[key]='data:image/webp;base64,'+readFileSync('assets/textures/sand/'+key+'-4096.webp').toString('base64')
const thumbnails=Array.from({length:13},(_,i)=>'data:image/jpeg;base64,'+readFileSync('assets/icons/'+i+'.jpg').toString('base64'))
const result=await build({define:{__THUMBS__:JSON.stringify(thumbnails),__MARINE__:JSON.stringify(embedded)},entryPoints:['src/main.js'],bundle:true,format:'iife',minify:true,write:false,legalComments:'inline'})
const license=readFileSync('node_modules/three/LICENSE','utf8')
const html=readFileSync('src/index.html','utf8').replace('<script>location.replace("Aquarium.html"+location.search)</script>',()=>'<script>/*! '+license+' */\n'+result.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script>')
writeFileSync('Aquarium.html',html)
