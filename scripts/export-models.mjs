import {T,V,clamp,noise,sin,mix} from '../src/core.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {bakeFin} from './bake-fin.mjs'
import {reef,reefs,bathymetry} from '../src/reef.js'
import {inverts} from '../src/inverts.js'
import {grotto,morayEel,cucumber} from '../src/benthic.js'
import {sandHeight} from '../src/anatomy.js'
import {Water} from '../src/fluid.js'
import {crustaceans} from '../src/crustaceans.js'
import {medusa} from '../src/jelly/index.js'
import {anemone} from '../src/anemone.js'
import {shoal} from '../src/fish.js'
import {softReef} from '../src/contact.js'
import {species} from '../src/species.js'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
globalThis.FileReader=class {
  async readAsArrayBuffer(blob){
    this.result=await blob.arrayBuffer()
    this.onloadend?.()
  }
}
mkdirSync('models',{recursive:true})
const names=['Blue-tang','Yellow-tang','Clownfish','Anthias','Green-chromis','Bannerfish','Six-line-wrasse','Flame-angelfish','Royal-gramma']
const adult=(name,a,k=-1)=>({name,rig:a.rig,k,animal:a,frames:[]})
function capture(){
  const scene=new T.Scene()
  reef(scene);grotto(scene)
  const residents=inverts(scene),ground=sandHeight(scene),bottom=bathymetry(scene)
  const water=new Water(reefs),dt=1/60
  for(let i=0;i<60;i++)water.step(.1)
  const garden=[
    anemone(scene,water,3,.81,1.35,1.43,1.18,328,'#89385a','#fa7862','#ffd8ad'),
    anemone(scene,water,-7.55,1.14,1.02,1.03,1.05,192,'#205b62','#39cdac','#dcff8a'),
    anemone(scene,water,-1.51,.75,-3.76,.68,.78,126,'#6b4592','#c27cfa','#ffd9f6')]
  for(let i=0;i<42;i++)for(const g of garden)g.step(dt)
  const fish=shoal(scene,water,bottom),critters=crustaceans(scene,ground,water)
  const eel=morayEel(scene,water),slug=cucumber(scene,ground,-2.14,2.49,1.13,0,'#a06948')
  const soft=softReef(scene,water,fish.list,garden)
  const collection=names.map((name,k)=>adult(name,fish.list.find(a=>a.k===k),k))
  collection.push(adult('Honeycomb-moray',eel),adult('Reef-crab',critters[0]),adult('Cleaner-shrimp',critters[2]),
    adult('Sea-cucumber',slug),adult('Sea-star',residents.animals[2]),adult('Giant-clam',residents.animals[0]))
  for(let tick=0;tick<=18*60;tick++){
    if(tick%3===0)water.step(dt*3)
    fish.move(dt);if(tick%2)soft.step(2*dt)
    for(const a of critters)a.move(tick*dt,dt)
    eel.move(tick*dt);slug.move(tick*dt);residents.move(tick*dt)
    for(const a of collection){
      if(a.animal.turnAge===0&&!a.turn&&tick>159&&tick<870)a.turn=Math.round(tick/2)
      if(tick%2)continue
      const {root,bones}=a.rig
      a.frames.push({
        p:root.position.clone(),q:root.quaternion.clone(),
        joints:bones.map(b=>[b.position.clone(),b.quaternion.clone()]),
        sheet:a.animal.membranes?.deformation.slice()
      })
    }
  }
  return collection
}
// Capture the detailed skin once. The second, back-face pass of the
// transparent bell is represented by a double-sided material in glTF.
function captureJelly(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera()
  camera.position.z=19.5;camera.updateMatrixWorld()
  reef(scene)
  const water=new Water(reefs),dt=1/60
  for(let i=0;i<60;i++)water.step(.1)
  const j=medusa(scene,water,.36,6.55,1.21,.47,.58)
  const a=adult('Blue-jellyfish',j)
  for(let tick=0;tick<=540;tick++){
    if(tick%3===0)water.step(dt*3)
    j.move(dt)
    if(tick%2||tick<60)continue
    j.prepare(12000,camera)
    a.frames.push({p:j.root.position.clone(),q:j.root.quaternion.clone(),
      joints:j.rig.bones.map(b=>[b.position.clone(),b.quaternion.clone(),b.scale.clone()])})
  }
  return a
}
// Sample shell and skin colour at bind vertices. The real-time shader's
// caustics, reflection, attenuation and the rest of the lighting stay in HTML.
const size=1254
const shell=execFileSync('ffmpeg',['-v','error','-i','assets/textures/benthic.png','-f','rawvideo','-pix_fmt','rgb24','-'],{windowsHide:true,maxBuffer:16000000})
assert.equal(shell.length,3*size*size)
function atlas(u,v,x,y,out){
  const fold=a=>1-Math.abs(a-2*Math.floor(a/2)-1)
  const tex=(t,c)=>Math.floor((c*.5+.009+.482*fold(t))*size)
  const i=3*(tex(u,x)+size*tex(v,y))
  return out.setRGB(shell[i]/255,shell[i+1]/255,shell[i+2]/255)
}
function vertexColor(g,name,k,part){
  const {position:p,color,uv,detail}=g.attributes
  const c=new T.Color(),tex=new T.Color()
  const marine=k>=0,st=species[k]
  for(let i=0;i<p.count;i++){
    const kind=detail.getX(i),x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    c.fromBufferAttribute(color,i)
    if(marine){
      if(kind< -2.5)c.multiplyScalar(.45)
      if(kind===-1&&detail.getZ(i)<.42)c.multiplyScalar(.091)
      if(kind< -1.5&&[0,2,5].includes(k)){
        const [ax,ay,bx,by,h]=st.pec
        const dx=(uv.getX(i)*size-(ax+bx)/2)/((ax-bx)*.71)
        const dy=(uv.getY(i)*size-(ay+by)/2)/(h*1.17)
        const t=clamp((1.08-Math.hypot(dx,dy))/.33)
        const f=t*t*(3-2*t)
        if(k===2)uv.setY(i,mix(uv.getY(i),(871+dy*18)/size,f))
        else uv.setXY(i,uv.getX(i)-f*.057,uv.getY(i)+f*.038)
      }
    }else{
      const grain=noise(x*154,y*154,z*154)
      c.multiplyScalar(.86+.26*grain)
      if(name==='Blue-jellyfish'){
        const s=uv.getX(i),v=uv.getY(i)
        const canal=clamp(7.5*sin(s*50.2655+.21*sin(v*13))-6.45)
        if(part==='水母外伞膜'){
          c.setRGB(.145,.461,1)
          c.lerp(tex.setRGB(.87,.971,1),clamp(canal*.67+.38*v**10+.095*grain))
        }else if(part==='水母边缘触丝')c.setRGB(.33,.63,.99)
        else c.setRGB(.54+.24*grain,.8+.11*grain,1)
      }
      if(name==='Honeycomb-moray'&&kind===6){
        atlas((x+z*.26)*1.48,(y+z*.46)*1.48,1,0,tex)
        c.lerp(tex,.81)
        c.multiplyScalar(.66+.44*noise(x*32,y*32,z*32))
      }
      if(name==='Sea-cucumber'&&kind===5){
        atlas(x*2.65,(y+z*.52)*2.65,0,1,tex)
        c.lerp(tex,.52)
      }
      if(name==='Cleaner-shrimp'&&kind===9){
        const f=noise(x*19,y*34,z*32)
        c.lerp(tex.setRGB(.016,.076,.25),.8*clamp((f+.12*grain-.42)*2.5))
        c.lerp(tex.setRGB(.47,.86,1),.47*clamp((grain-.75)*5.5))
      }
      if(name==='Reef-crab'&&kind===0){
        atlas(x*3.47+z*.57,y*3.47+z*.74,0,0,tex)
        c.multiplyScalar(.57+.55*tex.g+.35*grain)
      }
      if(name==='Giant-clam'&&c.b>c.r)c.multiplyScalar(.76+.26*sin(uv.getY(i)*26+4*grain)+.22*grain)
    }
    c.convertSRGBToLinear()
    color.setXYZ(i,clamp(c.r),clamp(c.g),clamp(c.b))
  }
}
function attachTexture(glb,key){
  const input=Buffer.from(glb),n=input.readUInt32LE(12)
  const json=JSON.parse(input.toString('utf8',20,20+n))
  const original=input.subarray(28+n)
  const tex=readFileSync('assets/textures/'+key+'.png')
  const offset=json.bufferViews.length
  json.bufferViews.push({buffer:0,byteOffset:original.length,byteLength:tex.length})
  json.images=[{bufferView:offset,mimeType:'image/png'}]
  json.textures=[{source:0}]
  for(const mat of json.materials)mat.pbrMetallicRoughness.baseColorTexture={index:0}
  const bin=Buffer.concat([original,tex,Buffer.alloc((4-tex.length%4)%4)])
  json.buffers[0].byteLength=bin.length
  const utf=Buffer.from(JSON.stringify(json))
  const text=Buffer.concat([utf,Buffer.alloc((4-utf.length%4)%4,32)])
  const header=Buffer.from(input.subarray(0,20)),chunk=Buffer.from(input.subarray(20+n,28+n))
  header.writeUInt32LE(28+text.length+bin.length,8)
  header.writeUInt32LE(text.length,12);chunk.writeUInt32LE(bin.length,0)
  return Buffer.concat([header,text,chunk,bin])
}

function framesToClips(a,bones,unit,finWeights){
  const clips=[],start=a.start||0
  const windows=a.animal.legs?[['Walk',0,150],['Swim',294,540]]:[[a.animal.cords?'Pulse':a.k>=0?'Swim':a.name==='Honeycomb-moray'?'Breathe':'Reef',start,start+a.duration]]
  for(const [label,lo,hi] of windows){
    const frames=a.frames.slice(lo,hi+1),times=frames.map((_,i)=>i/30)
    const tracks=[]
    function key(node,path,values,force=false){
      const base=node[path]
      if(!force&&values.every(v=>v.equals(base)))return
      if(path==='quaternion'){
        for(let i=1;i<values.length;i++)if(values[i].dot(values[i-1])<0){
          const q=values[i]
          q.set(-q.x,-q.y,-q.z,-q.w)
        }
      }
      const Type=path==='quaternion'?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack
      tracks.push(new Type(node.name+'.'+path,times,values.flatMap(v=>v.toArray())))
    }
    for(let i=1;i<bones.length;i++){
      const poses=frames.map(f=>f.joints[i-1])
      key(bones[i],'quaternion',poses.map(p=>p[1].clone()))
      if(poses[0][2])key(bones[i],'scale',poses.map(p=>p[2]))
      key(bones[i],'position',poses.map(p=>p[0].clone().multiplyScalar(unit)))
    }
    if(finWeights)tracks.push(new T.NumberKeyframeTrack('Fins.morphTargetInfluences',times,finWeights))
    if(a.k>=0||a.animal.legs||a.animal.cords){
      const stationary=tracks.slice()
      // Keep yaw and bank for the travelling clip. The model-space clip is useful
      // when the destination application provides locomotion along its own path.
      key(bones[0],'position',frames.map(f=>f.p.clone().sub(frames[0].p).multiplyScalar(.16)),true)
      key(bones[0],'quaternion',frames.map(f=>f.q.clone()),true)
      clips.push(new T.AnimationClip(label+'_InPlace',-1,stationary))
      clips.push(new T.AnimationClip(label+'_Travel',-1,tracks))
    }else{
      if(a.name==='Sea-cucumber'||a.animal.arms)key(bones[0],'position',frames.map(f=>f.p.clone().sub(frames[0].p).multiplyScalar(.16)))
      if(a.animal.arms)key(bones[0],'quaternion',frames.map(f=>f.q.clone()),true)
      clips.push(new T.AnimationClip(label,-1,tracks))
    }
  }
  return clips
}
async function exportRig(a){
  const scene=new T.Scene(),{rig,k,name}=a
  const unit=rig.root.scale.x*.16
  const carrier=new T.Bone()
  carrier.name='MotionRoot';scene.add(carrier)
  const bones=[carrier]
  for(const [i,src] of rig.bones.entries()){
    const bone=new T.Bone()
    bone.name='J'+String(i).padStart(3,'0')+'_'+T.PropertyBinding.sanitizeNodeName(src.name)
    const parent=rig.bones.indexOf(src.parent)
    bone.position.copy(rig.bind[i])
    if(parent>=0)bone.position.sub(rig.bind[parent])
    bone.position.multiplyScalar(unit)
    bones[parent+1].add(bone)
    bones.push(bone)
  }
  scene.updateMatrixWorld(true)
  const skeleton=new T.Skeleton(bones)
  a.start=k>=0?Math.max(0,(a.turn??86)-68):0
  a.duration=k>=0?150:240
  let finWeights,energy,triangles=0
  for(const src of rig.root.children.filter(o=>o.isSkinnedMesh)){
    if(src.name==='水母内伞膜')continue
    const g=src.geometry.clone()
    const fins=k>=0&&src.name==='弹性鳍膜'
    const attr=g.attributes
    for(let i=0;i<attr.position.count;i++){
      const joints=attr.skinIndex.array,w=attr.skinWeight.array,b=i*4
      for(let j=b;j<b+4;j++)joints[j]=w[j]>0?joints[j]+1:0
      if(attr.normal.getX(i)**2+attr.normal.getY(i)**2+attr.normal.getZ(i)**2<1e-10)attr.normal.setXYZ(i,0,1,0)
    }
    vertexColor(g,name,k,src.name)
    g.scale(unit,unit,unit)
    if(fins){
      const fit=bakeFin(g,a.frames.slice(a.start,a.start+a.duration+1).map(f=>f.sheet),unit)
      finWeights=fit.weights;energy=fit.energy
    }
    g.deleteAttribute('detail')
    if(k<0)g.deleteAttribute('uv')
    const m=name==='Cleaner-shrimp'
      ?new T.MeshPhysicalMaterial({vertexColors:true,metalness:0,roughness:.43,clearcoat:.61,clearcoatRoughness:.24,side:T.DoubleSide})
      :new T.MeshStandardMaterial({vertexColors:true,metalness:0,roughness:fins?.42:.55,side:T.DoubleSide,transparent:fins,opacity:fins?.81:1})
    if(a.animal.cords){
      m.transparent=true
      m.opacity=src.name==='水母外伞膜'?.43:.7
      m.roughness=.235
      m.emissive.setRGB(.011,.084,.25)
    }
    m.name=fins?'Translucent_web':src.name
    const mesh=new T.SkinnedMesh(g,m)
    mesh.name=fins?'Fins':k>=0?'Body':src.name
    scene.add(mesh);mesh.bind(skeleton,new T.Matrix4())
    triangles+=g.index.count/3
  }
  const clips=framesToClips(a,bones,unit,finWeights)
  const data=await new GLTFExporter().parseAsync(scene,{binary:true,animations:clips,trs:true})
  const bytes=k>=0?attachTexture(data,k===6?'reef':species[k].b?'shoal':'fish'):Buffer.from(data)
  const file=name+'.glb'
  writeFileSync('models/'+file,bytes)
  return {file,name:rig.root.name,bones:bones.length,triangles,clips:clips.map(c=>c.name),finEnergy:energy,bytes:bytes.length}
}
const partial=process.argv.includes('--jelly')
const result=partial?JSON.parse(readFileSync('models/manifest.json','utf8')).filter(m=>m.file!=='Blue-jellyfish.glb'):[]
for(const a of [...(partial?[]:capture()),captureJelly()]){
  const info=await exportRig(a)
  console.log(info.file,info.bones,info.triangles,info.finEnergy??'')
  result.push(info)
}
writeFileSync('models/manifest.json',JSON.stringify(result,null,2))
