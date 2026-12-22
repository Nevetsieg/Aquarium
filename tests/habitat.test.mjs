import {T,V} from '../src/core.js'
import {reef,reefs,bathymetry} from '../src/reef.js'
import {Water} from '../src/fluid.js'
import {shoal} from '../src/fish.js'
import {anemone} from '../src/anemone.js'
import {softReef} from '../src/contact.js'
import {inverts} from '../src/inverts.js'
import {grotto,morayEel} from '../src/benthic.js'
import assert from 'node:assert/strict'
const scene=new T.Scene()
reef(scene);grotto(scene);inverts(scene)
const ground=bathymetry(scene),w=new Water(reefs),dt=1/60
for(let i=0;i<60;i++)w.step(.1)
const garden=[
  anemone(scene,w,3,.81,1.35,1.43,1.18,328,'#89385a','#fa7862','#ffd8ad'),
  anemone(scene,w,-7.55,1.14,1.02,1.03,1.05,192,'#205b62','#39cdac','#dcff8a'),
  anemone(scene,w,-1.51,.75,-3.76,.68,.78,126,'#6b4592','#c27cfa','#ffd9f6')]
for(let i=0;i<42;i++)for(const g of garden)g.step(dt)
const fish=shoal(scene,w,ground),soft=softReef(scene,w,fish.list,garden)
const family=fish.list.filter(a=>a.k===2),p=new V(),scores=family.map(()=>0)
const eel=morayEel(scene,w)
const el=eel.rig.root.children.find(o=>o.isSkinnedMesh),g=el.geometry
// The neck-to-cranium ring must have two faces along each edge.
const rim=276*97,edges=new Uint16Array(96)
const indices=g.index.array
for(let i=0;i<indices.length;i+=3)for(let k=0;k<3;k++){
  const a=indices[i+k]-rim,b=indices[i+(k+1)%3]-rim
  if(a<0||b<0||a>=96||b>=96)continue
  if(Math.abs(a-b)===1)edges[Math.min(a,b)]++
  if(Math.abs(a-b)===95)edges[95]++
}
assert.ok(edges.every(v=>v===2))
let samples=0
for(let i=0;i<60*24;i++){
  if(i%3===0)w.step(dt*3)
  fish.move(dt)
  if(i%2===1)soft.step(2*dt)
  if(i%12===0){
    samples++
    for(const [j,a] of family.entries()){
      const host=garden[a.host.x>0?0:1]
      p.subVectors(a.fish.position,host.obj.position)
      let nearest=Infinity
      for(const {path} of host.paths)for(const q of path)nearest=Math.min(nearest,q.p.distanceToSquared(p))
      if(nearest<(.5*a.size+.057)**2&&p.y<host.h&&p.y>0)scores[j]++
    }
  }
}
const ratios=scores.map(n=>Math.round(100*n/samples))
console.log('near host tentacles, percent',ratios)
assert.ok(ratios.every(v=>v>50))
