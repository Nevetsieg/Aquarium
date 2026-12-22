// Bake one periodic 4K substrate. The same grain boundaries and fracture
// planes generate reflectance, height and tangent-space OpenGL normals.
import {mkdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
const dir='assets/textures/sand/'
mkdirSync(dir,{recursive:true})
const w=4096,mask=w-1,count=w*w
let state=419113
function random(){state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296}
const h=new Float32Array(count),tone=new Uint8Array(count),pigment=new Uint8Array(count)
for(let i=0;i<count;i++){
  h[i]=random()*.85;tone[i]=154+random()*54
}
// Elliptical shells, worn angular carbonate chips and sub-millimetre grains.
// The whole footprint, including any shell ribs, wraps around all four edges.
function layer(n,lo,hi,base){
  for(let i=0;i<n;i++){
    const x=random()*w,y=random()*w,t=random()*Math.PI,c=Math.cos(t),s=Math.sin(t)
    const r=lo+(hi-lo)*random()**1.9,stretch=.42+random()*.58,k=1/(stretch*r)
    const edge=Math.ceil(r*1.36),chipped=random(),style=random(),pore=random()
    const shade=style<.018?75+random()*68:style<.12?159+random()*43:202+random()*50
    const dye=style<.018?3:style<.09?2:style<.32?1:0
    const rx=(random()-.5)*.37,ry=(random()-.5)*.33
    const rib=r>10&&pore>.57,peak=(.18+.36*random())*r**.72
    const foot=base+random()*.72,offset=random()*5.6
    for(let b=(y|0)-edge;b<=(y|0)+edge;b++){
      const row=(b&mask)*w
      for(let a=(x|0)-edge;a<=(x|0)+edge;a++){
        let u=((a-x)*c+(b-y)*s)/r,v=((b-y)*c-(a-x)*s)*k
        v+=rx*u*u
        let d=u*u+v*v
        if(d>1.55)continue
        const angular=1-.31*chipped*Math.abs(u*v)+ry*(u*v*v*3-u*u*u)+rx*u*u*v
        d*=angular
        if(chipped>.46)d=Math.max(d,1.66*(u*.79+v*.39)**2,1.35*(v*.8-u*.27)**2)
        if(d>1)continue
        const j=row+(a&mask),facet=Math.min(.91+rx*u+ry*v,Math.sqrt(1-d))
        const grooves=rib?.076*Math.cos(21.3*v/(1.46+.47*u)+offset):0
        const z=foot+(facet+grooves)*peak+(random()-.5)*.26
        if(z<=h[j])continue
        h[j]=z; pigment[j]=dye
        tone[j]=Math.min(255,shade*(.902+.082*facet+grooves*.55)+random()*9)
      }
    }
  }
}
layer(1240000,1.05,4.6,.18)
layer(425000,2.1,8.5,.51)
layer(44000,5.1,15.2,.7)
layer(3300,9.3,25.8,1.2)
const rgb=Buffer.alloc(count*3),normal=Buffer.alloc(count*3),height=Buffer.alloc(count)
const byte=v=>Math.max(0,Math.min(255,Math.round(v)))
for(let y=0;y<w;y++)for(let x=0;x<w;x++){
  const i=x+y*w,j=i*3,fx=(x+1)&mask,bx=(x-1)&mask,fy=((y+1)&mask)*w,by=((y-1)&mask)*w
  const l=h[bx+y*w],r=h[fx+y*w],t=h[by+x],b=h[fy+x]
  const dx=(l-r)*.64,dy=(b-t)*.64,norm=127.5/Math.sqrt(1+dx*dx+dy*dy)
  normal[j]=byte(127.5+norm*dx);normal[j+1]=byte(127.5+norm*dy);normal[j+2]=byte(127.5+norm)
  height[i]=byte(h[i]*26)
  const p=pigment[i],v=tone[i]
  rgb[j]=byte(v+(p===2?14:p===3?-5:5))
  rgb[j+1]=byte(v-(p===2?2:0))
  rgb[j+2]=byte(v-(p===2?23:p===1?17:p===3?-2:7))
}
function save(data,id,gray=false){
  const flags=['-v','error','-y','-f','rawvideo','-s',w+'x'+w,'-pix_fmt',gray?'gray':'rgb24','-i','-','-frames:v','1']
  const target=dir+id+'-4096'
  const out=['-compression_level','5',target+'.png']
  if(!gray)out.push('-frames:v','1','-c:v','libwebp','-quality',id==='normal'?93:88,'-compression_level','4',target+'.webp')
  execFileSync('ffmpeg',[...flags,...out],{input:data,windowsHide:true})
}
save(rgb,'albedo');save(normal,'normal');save(height,'height',true)
console.log('Periodic 4096 x 4096 aragonite maps baked')
