import {T,V} from '../src/core.js'
import {shoal} from '../src/fish.js'
import {reef,reefs,bathymetry} from '../src/reef.js'
import {Water} from '../src/fluid.js'
import {crustaceans} from '../src/crustaceans.js'
import {sandHeight} from '../src/anatomy.js'
import {inverts} from '../src/inverts.js'
import {morayEel,grotto,cucumber} from '../src/benthic.js'
import {softReef} from '../src/contact.js'
import {anemone} from '../src/anemone.js'
import assert from 'node:assert/strict'
const scene=new T.Scene()
reef(scene);grotto(scene)
let transferred=0
const crossCurrent={
  sample(p,v){return v.set(.105,.026,.072)},
  kick(p,v,r){transferred+=v.length()*r}
}
const residents=inverts(scene),ground=sandHeight(scene),critters=crustaceans(scene,ground,crossCurrent)
const water=new Water(reefs),moray=morayEel(scene,water)
const sea=cucumber(scene,ground,-2.14,2.49,1.13,0,'#a06948')
const seaB=cucumber(scene,ground,6.1,2.51,.91,2.8,'#895132')
const fish=shoal(scene,water,bathymetry(scene))
const dt=1/60,p=new V()
let maxSlip=0,maxGap=0,unreachable=0,peakLegReach=0,minStance=8,swimTicks=0,stanceTicks=0,swingTicks=0
for(const a of critters){
  let walk=0,swim=0,walkN=0,swimN=0,front=false,back=false,slow=Infinity,fast=0
  let minForward=1,left=0,right=0,maxTurn=0,oldHeading=0
  const planted=Array(8).fill(null),steps=Array(8).fill(0)
  assert.equal(a.legs.length,8)
  for(let n=0;n<1440;n++){
    a.move(n*dt,dt)
    a.root.updateWorldMatrix(true,true)
    if(n>0)maxTurn=Math.max(maxTurn,Math.abs(Math.sin(a.root.rotation.y-oldHeading))/dt)
    oldHeading=a.root.rotation.y
    if(a.swim>0)planted.fill(null)
    if(a.swim>.99){
      swim+=a.frequency;swimN++;swimTicks++
      slow=Math.min(a.frequency,slow);fast=Math.max(a.frequency,fast)
    }
    front||=a.sweep>.85
    back||=a.sweep<-.85
    if(a.swim===0){
      walk+=a.frequency;walkN++
      if(a.shrimp&&n>0){
        const {x,z}=a.velocity,heading=a.root.rotation.y
        const alignment=(x*Math.cos(heading)-z*Math.sin(heading))/Math.hypot(x,z)
        minForward=Math.min(alignment,minForward)
        if(x<-.06)left++
        if(x>.06)right++
      }
      minStance=Math.min(minStance,a.planted)
      for(let j=0;j<a.legs.length;j++){
        const l=a.legs[j]
        p.copy(l.out).multiplyScalar(l.l3).applyMatrix4(a.rig.bones[l.j2].matrixWorld)
        if(l.grounded){
          stanceTicks++
          maxGap=Math.max(maxGap,Math.abs(p.y-ground(p.x,p.z)))
          if(planted[j])maxSlip=Math.max(maxSlip,planted[j].distanceTo(p))
          else {planted[j]=p.clone();steps[j]++}
          if(l.error>.0001)unreachable++
          peakLegReach=Math.max(peakLegReach,l.error)
        }else{planted[j]=null;swingTicks++}
      }
    }
  }
  assert.ok(steps.every(n=>n>10))
  assert.ok(swim/swimN>walk/walkN&&fast>slow+.04)
  if(a.shrimp){
    console.log('shrimp heading', {minForward,left,right,maxTurn})
    assert.ok(minForward>.99&&left>60&&right>60&&maxTurn<4)
  }else assert.ok(front&&back)
  console.log(a.root.name,'walk/swim Hz',walk/walkN,swim/swimN)
}
assert.ok(transferred>0)
console.log({transferred,minStance,maxSlip,maxGap,peakLegReach,unreachable,stanceTicks,swingTicks,swimTicks})
const colony=anemone(scene,water,3,.81,1.35,1.43,1.18,54,'#89385a','#fa7862','#ffd8ad')
const soft=softReef(scene,water,fish.list,[colony])
let peak=0,bend=0,turns=0,peakHz=0,lowHz=10,maxShear=0,maxLoss=0
const traces=fish.list.map(()=>({stroke:0,max:0,joints:0}))
for(let n=0;n<720;n++){
  if(n%3===0)water.step(dt*3)
  fish.move(dt)
  soft.step(dt)
  moray.move(n*dt);sea.move(n*dt);seaB.move(n*dt);residents.move(n*dt)
  for(const [j,a] of fish.list.entries()){
    if(a.turnAge===0)turns++
    const state=traces[j]
    state.max=Math.max(state.max,a.membranes.peak)
    state.joints=Math.max(state.joints,Math.abs(a.rig.bones[9].rotation.y))
    state.stroke+=Math.abs(a.tailVelocity)
    if(n%12===0){
      const shape=a.membranes.deformation
      for(let i=0;i<shape.length;i+=4){
        if(i%(11*8*4)<11*4)assert.ok(!shape[i]&&!shape[i+1]&&!shape[i+2])
        maxShear=Math.max(maxShear,Math.abs(shape[i+1]))
        maxLoss=Math.max(maxLoss,shape[i+2])
      }
    }
    peak=Math.max(peak,state.max)
    bend=Math.max(bend,Math.abs(a.bend))
    peakHz=Math.max(peakHz,a.frequency)
    lowHz=Math.min(lowHz,a.frequency)
  }
}
assert.ok(maxShear>.003&&maxShear<.05&&maxLoss>.002&&maxLoss<.12)
console.log({peak,maxShear,maxLoss,bend,turns,peakHz,lowHz,contacts:soft.stats,colonies:soft.colonies.length})
assert.ok(traces.every(a=>a.stroke>10&&a.joints>.025&&a.max>.001))
assert.ok(soft.stats.coral>0)
assert.ok(bend>.76&&turns>0&&peakHz>lowHz*1.6)
let skins=0,triangles=0
scene.updateMatrixWorld(true)
scene.traverse(o=>{
  if(!o.isSkinnedMesh)return
  skins++
  triangles+=o.geometry.index.count/3
  const {skinIndex:index,skinWeight:weight}=o.geometry.attributes
  assert.ok(o.skeleton.bones.length>1)
  o.skeleton.update()
  assert.ok(o.skeleton.boneMatrices.every(Number.isFinite))
  for(let i=0;i<index.count;i+=19){
    assert.ok(index.getX(i)<o.skeleton.bones.length&&index.getY(i)<o.skeleton.bones.length)
    assert.ok(Math.abs(weight.getX(i)+weight.getY(i)-1)<1e-6)
    o.getVertexPosition(i,p)
    assert.ok(Number.isFinite(p.lengthSq()))
  }
})
console.log({skins,triangles})
assert.equal(skins,86)
for(const animal of fish.list){
  const skin=animal.fish.children.find(c=>c.isSkinnedMesh)
  const full=skin.geometry
  animal.lod(51)
  assert.ok(skin.geometry.index.count<full.index.count*.4)
  assert.ok(skin.geometry.index.array.every(i=>i<full.attributes.position.count))
  animal.lod(211)
  assert.equal(skin.geometry,full)
}
const c=soft.colonies.find(a=>a.obj.name==='海扇')
const node=c.nodes.find(q=>q.occupied&&q.flexible>.73)
const rest=node.center.clone(),a=fish.list[0],neutral={sample:(p,v)=>v.set(0,0,0)}
const probe=softReef(new T.Scene(),neutral,[a],[])
for(let i=0;i<240;i++)c.step(dt,neutral,[])
a.fish.position.copy(rest);a.fish.rotation.set(0,0,0);a.fish.position.z+=a.size*a.halfWidth*.69
const pre=c.contacts
let impulse=0
for(let i=0;i<9;i++){
  probe.step(dt)
  c.step(dt,neutral,[a])
  impulse=Math.max(impulse,a.push.length())
}
const penetration=node.p.length()
const reflex=node.alarm
for(let i=0;i<210;i++)c.step(dt,neutral,[])
console.log({forcedHits:c.contacts-pre,penetration,impulse,recovery:node.p.length(),reflex,reopen:node.alarm})
assert.ok(reflex>.18&&reflex<.54&&node.alarm<.24)
assert.ok(c.contacts>pre&&penetration>.001&&impulse>0&&node.p.length()<penetration*.1)
assert.ok(maxGap<.001&&maxSlip<.0001&&minStance>=4)
const active=soft.colonies.filter(col=>col.obj.geometry.calices)
const bySpecies={}
for(const col of active){
  const anchors=col.obj.geometry.calices
  bySpecies[col.obj.name]=(bySpecies[col.obj.name]||0)+anchors.length/10
  assert.ok(anchors.every(Number.isFinite))
  for(let i=0;i<anchors.length;i+=10){
    assert.ok(anchors[i+3]>0)
    assert.ok(Math.abs(Math.hypot(...anchors.subarray(i+4,i+7))-1)<1e-5)
  }
  const origin=p.fromArray(anchors).add(col.obj.position)
  assert.ok(col.stimulate(origin)>0)
  for(let i=0;i<38;i++)col.step(dt,neutral,[])
  assert.ok(col.nodes.some(n=>n.alarm>.8))
  for(let i=0;i<300;i++)col.step(dt,neutral,[])
  assert.ok(col.nodes.every(n=>n.alarm<.094))
}
console.log('live colonies',active.length,bySpecies)
assert.equal(active.length,39)
assert.equal(Object.keys(bySpecies).length,5)
