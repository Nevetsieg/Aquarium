import {T,V} from '../src/core.js'
import {reef,reefs,bathymetry} from '../src/reef.js'
import {Water} from '../src/fluid.js'
import {shoal} from '../src/fish.js'
import {anemone} from '../src/anemone.js'
import {softReef} from '../src/contact.js'
import {inverts} from '../src/inverts.js'
import {grotto} from '../src/benthic.js'
import assert from 'node:assert/strict'

const scene=new T.Scene(),dt=1/60
reef(scene);grotto(scene);inverts(scene)
const bottom=bathymetry(scene),w=new Water(reefs)
const mode=process.argv[2]||'full',precision=Number(process.argv[3]||1)
w.precision=precision
for(let i=0;i<60;i++)w.step(.1)
if(mode==='still')w.sample=(p,v)=>v.set(0,0,0)
const garden=[
  anemone(scene,w,3,.81,1.35,1.43,1.18,328,'#89385a','#fa7862','#ffd8ad'),
  anemone(scene,w,-7.55,1.14,1.02,1.03,1.05,192,'#205b62','#39cdac','#dcff8a'),
  anemone(scene,w,-1.51,.75,-3.76,.68,.78,126,'#6b4592','#c27cfa','#ffd9f6')]
for(let i=0;i<42;i++)for(const g of garden)g.step(dt)
const fish=shoal(scene,w,bottom),soft=softReef(scene,w,mode==='full'?fish.list:[],garden)
const stats=garden.map(g=>g.paths.map(({path})=>({last:path.at(-1).p.clone(),vel:new V(),bend:0,speed:0,turn:0,peak:0,mean:0,avgV:0,spikes:0})))
let n=0,error=0
const prev=new V(),dir=new V(),vel=new V()
const step=precision===2?1:2,waterStep=[4,3,2][precision]
for(let i=1;i<=60*Number(process.env.PROBE_SECONDS||15);i++){
  if(mode!=='still'&&i%waterStep===0)w.step(dt*waterStep)
  if(mode==='full')fish.move(dt)
  if(i%step)continue
  if(mode==='full'||mode==='rock')soft.step(step*dt)
  else for(const g of garden)g.step(step*dt)
  if(i>60)n++
  for(let k=0;k<garden.length;k++){
    const g=garden[k]
    for(let j=0;j<g.paths.length;j++){
      const {path,len,dir:axis}=g.paths[j],m=stats[k][j]
      const tip=path.at(-1).p
      vel.subVectors(tip,m.last).multiplyScalar(1/(step*dt*g.h))
      if(i>60){
        m.speed=Math.max(m.speed,vel.length())
        m.mean+=vel.length();m.avgV+=vel.lengthSq()
        m.turn=Math.max(m.turn,vel.distanceTo(m.vel))
        m.peak=Math.max(m.peak,dir.subVectors(tip,path[0].p).normalize().angleTo(axis))
        if(vel.length()>1)m.spikes++
        for(let l=1;l<path.length;l++){
          dir.subVectors(path[l].p,path[l-1].p)
          error=Math.max(error,Math.abs(dir.length()/len-1))
          if(l>1)m.bend=Math.max(m.bend,prev.angleTo(dir))
          prev.copy(dir)
        }
      }
      m.vel.copy(vel);m.last.copy(tip)
    }
  }
}
function quantile(row,key,f){
  const a=row.map(m=>m[key]).sort((a,b)=>a-b)
  return +a[Math.round((a.length-1)*f)].toFixed(3)
}
const summary=stats.map(row=>{
  for(const s of row){s.mean/=n;s.avgV=Math.sqrt(s.avgV/n)}
  const out={}
  for(const key of ['mean','avgV','speed','turn','peak','bend'])out[key]=[.5,.95,1].map(f=>quantile(row,key,f)).join(' / ')
  out.fast=row.filter(m=>m.spikes>0).length
  return out
})
console.log(mode,precision,soft.stats.anemone,error,JSON.stringify(summary))
assert.ok(error<.00001)
if(mode==='full')assert.ok(soft.stats.anemone>0,'clownfish never contacted the tentacles')
for(const row of stats){
  assert.ok(row.every(m=>m.bend<=.286&&m.speed<.74&&m.turn<.19),'local folding or abrupt reversal')
  if(mode==='still')assert.ok(row.every(m=>m.speed<1e-6))
  else assert.ok(quantile(row,'mean',.5)>.001,'idle tentacles should still respond to water')
}
// Sweep over a resting tip. It should move perceptibly, then settle without
// a discontinuity or a lingering bend when the pointer leaves the animal.
w.sample=(p,v)=>v.set(0,0,0)
const g=garden[0],tip=g.paths[0].path.at(-1),start=tip.rest
for(let i=0;i<200;i++)g.step(dt)
const last=tip.p.clone()
g.push(last.clone().add(g.obj.position),new V(3,0,.2))
let excursion=0,maxSpeed=0
for(let i=0;i<270;i++){
  g.step(dt)
  excursion=Math.max(excursion,start.distanceTo(tip.p))
  maxSpeed=Math.max(maxSpeed,last.distanceTo(tip.p)/dt)
  last.copy(tip.p)
}
assert.ok(excursion>.006&&excursion<g.h*.18&&maxSpeed<g.h*.73)
assert.ok(tip.p.distanceTo(start)<.0001)
console.log('pointer', {excursion,maxSpeed})

// Controlled cross-current on identical stems. Changing softness must
// change compliance, while zero sway must isolate flow without locking tips.
const sample=anemone(scene,w,0,0,0,1,1,12,'#89385a','#fa7862','#ffd8ad')
const edge=sample.paths[0].path.at(-1),v0=edge.rest
w.sample=(p,v)=>v.set(.32,.01,0)
function deflection(softness,sway){
  Object.assign(sample.motion,{softness,sway})
  for(let i=0;i<240;i++){
    last.copy(edge.p)
    sample.step(dt)
    assert.ok(last.distanceTo(edge.p)<.015)
  }
  return edge.p.distanceTo(v0)
}
const firm=deflection(0,50),softTip=deflection(100,50),wide=deflection(100,100),calm=deflection(100,0)
console.log({firm,softTip,wide,calm})
assert.ok(softTip>firm*1.35&&wide>softTip*1.4&&calm<.001)
sample.push(edge.p.clone(),new V(2,0,0))
for(let i=0;i<21;i++)sample.step(dt)
assert.ok(edge.p.distanceTo(v0)>.004)
