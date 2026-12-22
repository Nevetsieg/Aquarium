import assert from 'node:assert/strict'
import {T,V} from '../src/core.js'
import {reef,reefs} from '../src/reef.js'
import {Water} from '../src/fluid.js'
import {anemone} from '../src/anemone.js'
const scene=new T.Scene()
reef(scene)
const water=new Water(reefs),clock=1/30
const g=anemone(scene,water,3,.81,1.35,1.43,1.18,328,'#89385a','#fa7862','#ffd8ad')
const base=water.sample.bind(water)
const traces=g.paths.map(({path})=>({tip:path.at(-1),v:new V(),prev:new V()}))
const close=[]
for(const [i,t] of traces.entries())for(const other of traces.slice(0,i)){
  const d=t.tip.rest.distanceTo(other.tip.rest)
  if(d>.15&&d<.4)close.push([t,other])
}
// Replay exactly the same main flow over the same tentacle roots, once
// with cell interpolation alone and once with the fine rotational field.
const cold=new V(2,2,2),v=new V()
assert.ok(water.sample(cold,v,1).lengthSq()===0)
for(let i=0;i<60;i++)water.step(.1)
const record=[]
for(const fine of [0,1]){
  const main=new Water(reefs)
  for(let i=0;i<3;i++)main.v[i].set(water.v[i])
  main.t=water.t
  main.eddies=water.eddies
  const offsets=[main.eddies.x,main.eddies.y,main.eddies.z]
  for(const {path} of g.paths)for(const link of path){
    link.p.copy(link.rest);link.bend.set(0,0,0);link.rate.set(0,0,0)
  }
  water.sample=(p,out)=>main.sample(p,out,fine)
  let common=0,local=0,peak=0,frames=0
  for(let frame=0;frame<360;frame++){
    if(frame%3===0)main.step(.1)
    g.step(clock)
    for(const t of traces){
      t.v.subVectors(t.tip.p,t.prev).divideScalar(clock*g.h)
      t.prev.copy(t.tip.p)
      if(frame>60)peak=Math.max(peak,t.v.length())
    }
    if(frame<=60)continue
    for(const [a,b] of close){
      common+=a.v.lengthSq()+b.v.lengthSq()
      local+=a.v.distanceToSquared(b.v)
      frames++
    }
  }
  ;[main.eddies.x,main.eddies.y,main.eddies.z]=offsets
  record.push({fine,relativeMotion:Math.sqrt(local/common),speed:Math.sqrt(common/frames*.5),peak})
}
water.sample=base
console.table(record)
assert.ok(record[1].relativeMotion>record[0].relativeMotion*1.14)
assert.ok(record[1].peak<.65)
assert.ok(record[1].speed<1.6*record[0].speed)
