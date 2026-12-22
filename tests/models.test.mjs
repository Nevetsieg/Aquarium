import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {drawModel,saveCatalog} from '../scripts/catalog.mjs'
import assert from 'node:assert/strict'
// Browser-independent GLB playback. Decode embedded PNGs through the installed
// image decoder, leaving parsed meshes and animation to the standard GLTF loader.
globalThis.self=globalThis
globalThis.createImageBitmap=async blob=>{
  const data=Buffer.from(await blob.arrayBuffer())
  assert.equal(data.toString('ascii',1,4),'PNG')
  const width=data.readUInt32BE(16),height=data.readUInt32BE(20)
  const pixels=execFileSync('ffmpeg',['-v','error','-i','-','-f','rawvideo','-pix_fmt','rgba','-'],{input:data,windowsHide:true,maxBuffer:16000000})
  assert.equal(pixels.length,width*height*4)
  return {width,height,data:pixels}
}
const manifest=JSON.parse(readFileSync('models/manifest.json','utf8'))
assert.equal(manifest.length,16)
const loader=new GLTFLoader(),point=new T.Vector3(),v=new T.Vector3()
let motions=0,files=0,morphs=0,triangles=0,finEnergy=1
for(const info of manifest){
  const buf=readFileSync('models/'+info.file)
  assert.equal(buf.readUInt32LE(8),buf.length)
  const raw=JSON.parse(buf.toString('utf8',20,20+buf.readUInt32LE(12)))
  assert.equal(raw.asset.version,'2.0')
  assert.ok(raw.buffers.every(b=>!b.uri))
  assert.ok((raw.images||[]).every(b=>!b.uri))
  const parsed=await loader.parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length),'')
  const scene=parsed.scene,meshes=[]
  scene.traverse(o=>{if(o.isSkinnedMesh)meshes.push(o)})
  assert.ok(meshes.length>0,info.file)
  const fish=info.finEnergy!=null
  if(fish){
    assert.ok(info.finEnergy>.95)
    finEnergy=Math.min(finEnergy,info.finEnergy)
    assert.equal(meshes.length,2)
  }
  scene.updateMatrixWorld(true)
  let sum=0
  for(const mesh of meshes){
    const g=mesh.geometry,{position,skinWeight,skinIndex,normal}=g.attributes
    assert.equal(mesh.skeleton.bones.length,info.bones)
    assert.ok(g.index.array.every(i=>i<position.count))
    sum+=g.index.count/3
    if(fish){
      assert.equal(mesh.material.map?.image?.width,1254)
      assert.ok(g.attributes.uv.array.every(x=>Number.isFinite(x)))
    }
    for(let i=0;i<position.count;i++){
      assert.ok(Math.abs(skinWeight.getX(i)+skinWeight.getY(i)-1)<1e-5)
      assert.ok(skinIndex.getX(i)<info.bones&&skinIndex.getY(i)<info.bones)
      assert.ok(Math.abs(v.fromBufferAttribute(normal,i).lengthSq()-1)<1e-3)
      if(i%53===0){
        mesh.getVertexPosition(i,point)
        assert.ok(point.distanceTo(v.fromBufferAttribute(position,i))<1e-5,'bind '+info.file)
      }
    }
  }
  assert.equal(sum,info.triangles)
  triangles+=sum
  assert.deepEqual(parsed.animations.map(a=>a.name),info.clips)
  const mixer=new T.AnimationMixer(scene)
  for(const clip of parsed.animations){
    assert.ok(clip.validate()&&clip.duration>=4)
    if(info.file==='Blue-jellyfish.glb'){
      assert.ok(meshes.length===4&&meshes.every(m=>m.material.transparent))
      assert.equal(clip.tracks.filter(t=>t.name.endsWith('.scale')).length,21)
      assert.ok(clip.tracks.filter(t=>t.name.endsWith('.position')).length>650)
    }
    for(const track of clip.tracks)assert.ok(track.values.every(Number.isFinite))
    const action=mixer.clipAction(clip).play()
    let maximum=0
    const travel=clip.name.endsWith('Travel'),origin=scene.getObjectByName('MotionRoot')
    if(info.file==='Cleaner-shrimp.glb'&&clip.name==='Walk_Travel'){
      const direction=new T.Vector3(),prev=new T.Vector3(),vel=new T.Vector3()
      let minimum=1,turns=0
      for(let j=0;j<clip.duration*30;j++){
        mixer.setTime(j/30)
        direction.set(1,0,0).applyQuaternion(origin.quaternion)
        direction.y=0;direction.normalize()
        vel.subVectors(origin.position,prev);vel.y=0
        if(j)minimum=Math.min(minimum,direction.dot(vel.normalize()))
        if(Math.abs(direction.x)<.22)turns++
        prev.copy(origin.position)
      }
      assert.ok(minimum>.99&&turns>0)
      console.log('Blue shrimp GLB travel alignment',minimum)
    }
    for(let i=0;i<25;i++){
      mixer.setTime(clip.duration*(i+.1)/25)
      scene.updateMatrixWorld(true)
      if(travel)maximum=Math.max(maximum,origin.position.length())
      for(const mesh of meshes){
        mesh.skeleton.update()
        assert.ok(mesh.skeleton.boneMatrices.every(Number.isFinite))
        if(fish&&mesh.name==='Fins'){
          assert.equal(mesh.morphTargetInfluences.length,8)
          assert.ok(mesh.morphTargetInfluences.some(x=>Math.abs(x)>1e-5))
          morphs++
        }
        const count=mesh.geometry.attributes.position.count
        for(let j=0;j<count;j+=349){
          mesh.getVertexPosition(j,point)
          if(!travel)maximum=Math.max(maximum,v.fromBufferAttribute(mesh.geometry.attributes.position,j).distanceTo(point))
          assert.ok(Number.isFinite(point.lengthSq())&&point.length()<6,info.file+' clip '+clip.name)
        }
      }
    }
    assert.ok(maximum>.00005,info.file+' '+clip.name+' movement '+maximum)
    motions++;action.stop()
  }
  drawModel(scene,parsed.animations[0],info,files)
  files++
  console.log(info.file,info.clips.join(', '))
}
assert.equal(morphs,450)
saveCatalog()
console.log({files,motions,triangles,morphs,finEnergy})
