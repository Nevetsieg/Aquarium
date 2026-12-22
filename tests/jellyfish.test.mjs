import {T,V} from '../src/core.js'
import {reef,reefs,bathymetry} from '../src/reef.js'
import {Water} from '../src/fluid.js'
import {jellyfish} from '../src/jelly/index.js'
import assert from 'node:assert/strict'
const scene=new T.Scene()
reef(scene)
const ground=bathymetry(scene),w=new Water(reefs),camera=new T.PerspectiveCamera()
camera.position.set(0,4.57,19.5);camera.updateMatrixWorld()
for(let i=0;i<60;i++)w.step(.1)
const group=jellyfish(scene,w)
assert.equal(group.length,3)
const d=new V(),v=new V(),t=new V(),u=new V()
const summary=group.map(jelly=>({bones:jelly.rig.bones.length,error:0,speed:0,bend:0,turn:0,
  width:0,drift:0,alarm:0,clearance:99,margin:20,span:0,samples:0}))
const stress=process.argv.includes('--stress')
const dt=1/60,length=Number(process.env.PROBE_SECONDS||(stress?80:24))
for(const j of group){
  j.origin=j.root.position.clone()
  for(const cord of j.cords)for(const node of cord.points)node.velocity=new V()
}
for(let frame=1;frame<=60*length;frame++){
  if(stress){
    w.precision=Math.floor(frame/900)%3
    w.power=frame%1500<320?0:2
  }
  const stride=[4,3,2][w.precision]
  if(frame%stride===0)w.step(stride/60)
  for(const [k,j] of group.entries()){
    if(frame===480||stress&&frame%331===0)j.startle()
    j.move(dt)
    const s=summary[k]
    s.width=Math.max(s.width,j.pulse)
    s.drift=Math.max(s.drift,j.root.position.distanceTo(j.origin))
    s.alarm=Math.max(s.alarm,j.alarm)
    if(frame%30===0){
      j.prepare(1400,camera)
      j.root.updateMatrixWorld()
      for(const b of j.rig.bones)assert.ok(Math.abs(1-b.quaternion.length())<1e-5)
    }
    for(const cord of j.cords){
      const pts=cord.points
      for(let i=1;i<pts.length;i++){
        const point=pts[i],p=point.p
        s.margin=Math.min(s.margin,3-p.z,9+p.z,10-Math.abs(p.x),9-p.y)
        if(frame%12===0)s.clearance=Math.min(s.clearance,p.y-ground(p.x,p.z,.04))
        t.subVectors(p,pts[i-1].p)
        s.error=Math.max(s.error,Math.abs(t.length()/cord.len-1))
        if(i>1)s.bend=Math.max(s.bend,u.angleTo(t))
        u.copy(t)
        if(i===pts.length-1){
          s.span+=p.distanceTo(pts[0].p)/(cord.len*cord.count);s.samples++
        }
        v.subVectors(p,point.bone.userData.last??p).multiplyScalar(60)
        if(frame>60){
          s.speed=Math.max(s.speed,v.length())
          s.turn=Math.max(s.turn,v.distanceTo(point.velocity))
        }
        point.velocity.copy(v)
        ;(point.bone.userData.last??=new V()).copy(p)
      }
    }
  }
}
for(const s of summary)s.span/=s.samples
console.table(summary)
for(const s of summary){
  assert.ok(s.error<1e-5&&s.bend<.43)
  assert.ok(s.width>.97&&s.drift>.14&&s.alarm>.8)
  assert.ok(s.margin>0&&s.clearance>0&&s.span>.5)
  assert.ok(s.speed<2.1&&s.turn<.61)
}
