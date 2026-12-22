import assert from 'node:assert/strict'
import {T,V} from '../src/core.js'
import {reef,reefs,bathymetry} from '../src/reef.js'
import {Water} from '../src/fluid.js'
import {shoal} from '../src/fish.js'
import {crustaceans} from '../src/crustaceans.js'
import {sandHeight} from '../src/anatomy.js'
import {inverts} from '../src/inverts.js'
import {morayEel,grotto} from '../src/benthic.js'
import {attention} from '../src/attention.js'
import {softReef} from '../src/contact.js'
import {anemone} from '../src/anemone.js'
const scene=new T.Scene(),dt=1/60
reef(scene);grotto(scene)
const ground=sandHeight(scene),bottom=bathymetry(scene)
const water=new Water(reefs),fish=shoal(scene,water,bottom)
const critters=crustaceans(scene,ground,water)
const sea=inverts(scene),eel=morayEel(scene,water)
const garden=[anemone(scene,water,3,.81,1.35,1.43,1.18,68,'#89385a','#fa7862','#ffd8ad')]
const input=attention(scene,water,ground,fish,critters,eel,garden)
const t0=fish.list[0],watch=t0.fish.position.clone().add(new V(1.47,.07,0))
const ray=new T.Ray(new V(watch.x,watch.y,15),new V(0,0,-1))
input.point(ray,null)
for(let i=0;i<240;i++){input.step(dt);fish.move(dt,input)}
console.log('curiosity',t0.interest,t0.nibbles)
assert.ok(t0.interest>.42&&t0.nibbles>0)
input.leave()
const yaw=t0.yaw
fish.startle(t0,t0.fish.position.clone().add(new V(.23,0,.03)))
for(let i=0;i<67;i++){input.step(dt);fish.move(dt,input)}
assert.ok(t0.flee>.75&&Math.cos(t0.yaw-yaw)<-.36)
for(let i=0;i<76;i++){input.step(dt);fish.move(dt,input)}
assert.equal(t0.flee,0)
const meal=new V(1.86,.24,0).applyQuaternion(t0.fish.quaternion).add(t0.fish.position)
input.feed(meal)
assert.equal(input.grain.count,12)
for(let i=0;i<180;i++){input.step(dt);fish.move(dt,input)}
console.log('food',input.stats)
assert.ok(input.stats.eaten>0)
for(let i=0;i<1020;i++)input.step(dt)
assert.equal(input.grain.count,0)
assert.equal(fish.list.filter(a=>a.k===2).length,8)
assert.ok(fish.list.filter(a=>a.k===2).every(a=>a.size<=.56))
const g=garden[0]
const tip=g.paths[0].path.at(-1).p.clone().add(g.obj.position)
ray.origin.set(tip.x,tip.y,15)
input.point(ray,tip,8,-2)
assert.ok(g.brush.life>.1)
const soft=softReef(scene,water,[],garden)
const collision=soft.clearance.pairs.find(p=>p.wa>.8&&p.room<.04&&p.a.flexible>.7)
assert.ok(collision)
const {a,b,axis,room}=collision
a.p.addScaledVector(axis,-room-.081)
soft.clearance.solve(2)
const distance=b.p.clone().sub(a.p).dot(axis)
assert.ok(distance-room<.01)
console.log('clearance residual',distance-room)
for(let i=0;i<100;i++){
  if(i%3===0)water.step(dt*3)
  soft.step(2*dt)
}
assert.equal(g.brush.life,0)
assert.ok(g.paths.every(({path,len})=>path.slice(1).every((p,i)=>Math.abs(p.p.distanceTo(path[i].p)-len)<1e-5)))
const shrimp=critters[3],crab=critters[0]
shrimp.startle();crab.startle();eel.startle()
const first=eel.head.clone()
let jump=0,guard=0,early,concealed,withdrawal
for(let i=1;i<=522;i++){
  shrimp.move(i*dt,dt);crab.move(i*dt,dt);eel.move(i*dt)
  jump=Math.max(jump,shrimp.jump);guard=Math.max(guard,crab.guard)
  if(i===18)early=eel.hide
  if(i===132){concealed=eel.hide;withdrawal=first.distanceTo(eel.head)}
}
console.log('defence',{early,concealed,withdrawal,jump,guard})
assert.ok(early>0&&early<.12&&concealed>.98&&withdrawal>.8&&eel.hide<.01)
assert.ok(jump>.97&&guard>.97&&!crab.guard&&!shrimp.jump)
const star=sea.animals[3],base=star.root.position.clone()
let tick=0
function advance(n){for(let i=0;i<n;i++)sea.move(++tick*dt)}
advance(1200)
console.log('star wall',base.toArray(),star.root.position.toArray())
assert.ok(star.s>.6&&star.root.position.z>2.8&&star.root.position.y>base.y+.63)
star.startle(3);advance(18)
assert.ok(star.arms[3].soft>.95&&star.arms.filter(a=>a.soft>.1).length===1)
const oldY=star.root.position.y
star.startle(1);advance(15);star.startle(4)
assert.ok(star.falling&&star.drops===1)
advance(240)
assert.ok(!star.falling&&star.root.position.y<oldY-.45)
const ref=star.root.position.clone()
advance(480)
assert.ok(star.root.position.distanceTo(ref)>.13)
console.log('star recovery',ref.toArray(),star.root.position.toArray())
