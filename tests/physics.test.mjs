import assert from 'node:assert/strict'
import {T,V} from '../src/core.js'
import {reef,reefs,bathymetry} from '../src/reef.js'
import {Water} from '../src/fluid.js'
import {shoal} from '../src/fish.js'
import {Waves} from '../src/surface.js'
import {anemone} from '../src/anemone.js'
const scene=new T.Scene()
reef(scene)
const bounds=new T.Box3().setFromObject(scene)
console.log('Reef bounds',bounds.min.toArray(),bounds.max.toArray())
assert.ok(bounds.max.y<8.5&&bounds.max.x<=10.1&&bounds.min.x>=-10.1&&bounds.max.z<=3.1)
assert.ok(bounds.min.z< -8.99)
const bottom=bathymetry(scene)
const water=new Water(reefs),waves=new Waves()
const colony=anemone(scene,water,3,.81,1.35,1.43,1.18,54,'#89385a','#fa7862','#ffd8ad')
const fish=shoal(scene,water,bottom)
const start=new V(2,5,1),v=new V(1,1,-1)
water.kick(start,v,.61)
const before=water.divergence()
water.project()
const after=water.divergence()
console.log('projection',before,after)
assert.ok(after<before*.15)
for(const component of water.v)component.fill(0)
const dt=1/60,len=Number(process.env.SECONDS_PER_PHASE||12)*60
let last,peakSpeed=0,maxStretch=0,peakSurface=0
const result=[]
for(const power of [0,1,2]){
  water.power=power
  let sumV=0,sumTips=0,sumTail=0,div=0,frames=0,near=0,peakFish=0,meanSide=0
  for(let i=0;i<len;i++){
    if(i%3===0){water.step(dt*3);waves.drive(water)}
    waves.step(dt)
    fish.move(dt)
    colony.step(dt)
    if(i%12===0){
      const tips=colony.paths.map(({path})=>path.at(-1).p.clone())
      if(i>len*.25){
        sumV+=water.sample(new V(3,1.46,1.42),v).length()
        sumTips+=tips.reduce((sum,p,j)=>sum+p.distanceTo(last[j]),0)/tips.length/.2
        sumTail+=Math.abs(fish.list[0].spine[8].x)
        div+=water.divergence();frames++
        meanSide+=Math.abs(fish.list[0].fish.position.x)
      }
      last=tips
      peakSpeed=Math.max(peakSpeed,...water.v.map(a=>Math.max(...a,-Math.min(...a))))
      peakSurface=Math.max(peakSurface,Math.max(...waves.height),-Math.min(...waves.height))
      for(const {path,len} of colony.paths)for(let j=1;j<path.length;j++){
        maxStretch=Math.max(maxStretch,path[j].p.distanceTo(path[j-1].p)/len-1)
      }
      for(const a of fish.list){
        const p=a.fish.position
        assert.ok(Math.abs(p.x)<10&&p.y>0&&p.y<9&&p.z>-9&&p.z<3)
        peakFish=Math.max(peakFish,a.speed)
        if(reefs.some(([x,y,z,r,h,d])=>((p.x-x)/r)**2+((p.y-y)/h)**2+((p.z-z)/d)**2<1))near++
        for(const b of a.spine)assert.ok(Number.isFinite(b.length()))
      }
    }
  }
  result.push({power,flow:sumV/frames,tips:sumTips/frames,tail:sumTail/frames,divergence:div/frames,near,peakFish,meanSide:meanSide/frames})
}
console.table(result)
console.log({peakSpeed,maxStretch,peakSurface})
assert.ok(result[2].flow>result[0].flow+.04&&result[2].tips>result[0].tips+.01)
assert.ok(peakSurface<.6&&peakSpeed<15&&maxStretch<.14)
assert.ok(result.every(row=>!row.near))
