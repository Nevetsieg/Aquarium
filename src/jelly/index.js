import {V,T,clamp,sin,cos} from '../core.js'
import {Rig} from '../rig.js'
import {bell} from './skin.js'
import {strands} from './strands.js'
const up=new V(0,1,0),dir=new V(),stream=new V(),jet=new V(),axis=new V(),rot=new T.Quaternion()

// A short power stroke, a slower refill and a coasting interval. Water
// drag acts on the bell, while each hanging strand integrates independently.
export function medusa(scene,water,x,y,z,r,phase){
  const rig=new Rig(scene,'蓝水母'),root=rig.root
  const hood=bell(rig,phase),fringe=strands(rig,hood,r,phase)
  const bellLod=hood.build(),armLod=fringe.build()
  const p=root.position.set(x,y,z),velocity=new V(),center=new V()
  root.scale.setScalar(r)
  let clock=phase,age=0,alarm=0,dirty=true
  const rate=.32+.086*(.5-r)/.2
  const beat=offset=>hood.pulse(clock-.07-offset)
  function steer(){
    const a=age*.347+phase*6.28
    dir.set(.31*cos(a)+.21*(x-p.x)-.24*stream.x,1,.28*sin(.67*a+.89)+.42*(z-p.z))
    dir.normalize()
    rot.setFromUnitVectors(up,dir)
  }
  function frameTarget(){
    center.copy(p)
    center.y-=r*2
  }
  steer();root.quaternion.copy(rot)
  hood.flex(clock);fringe.seed();fringe.pose();frameTarget()
  function startle(){
    if(alarm>.33)return
    alarm=1
  }
  function move(dt){
    age+=dt
    const before=beat(0)
    clock+=dt*rate*(1+1.17*alarm)
    const stroke=Math.max(0,beat(0)-before)
    alarm*=Math.exp(-dt*1.6)
    water.sample(p,stream,.21)
    stream.clampLength(0,1)
    steer()
    root.quaternion.slerp(rot,1-Math.exp(-dt*1.77))
    axis.copy(up).applyQuaternion(root.quaternion)
    const force=stroke*(.87+.34*alarm)*Math.sqrt(r/.43)
    velocity.addScaledVector(axis,force)
    velocity.addScaledVector(stream,dt*.41)
    velocity.x+=dt*(.24*(x-p.x)+.05*sin(age*.53+phase))
    velocity.y+=dt*(.63*(y-p.y)-.836*rate*Math.sqrt(r/.43))
    velocity.z+=dt*.51*(z-p.z)
    velocity.multiplyScalar(Math.exp(-dt*.96))
    p.addScaledVector(velocity,dt)
    p.x=clamp(p.x,-9.16,9.16)
    p.y=clamp(p.y,5.55,8.06)
    p.z=clamp(p.z,-1.23,2.1)
    if(force>0){
      const nozzle=jet.copy(p).addScaledVector(axis,-r*.63)
      if(before<.82&&beat(0)>=.82)water.eddies.shed(nozzle,axis,r,stream)
      water.kick(nozzle,axis.multiplyScalar(-force*.51),r*.62)
    }
    hood.flex(clock)
    fringe.move(water,dt,beat)
    frameTarget()
    dirty=true
  }
  function prepare(pixels,camera){
    if(dirty){fringe.pose();dirty=false}
    const px=pixels*r*2/Math.max(.4,-jet.copy(p).applyMatrix4(camera.matrixWorldInverse).z)
    bellLod(px);armLod(px)
  }
  const subject={fish:{name:root.name,position:center},vel:velocity,magnification:1.55/r,pitch:.018}
  return {root,rig,velocity,subject,r,move,prepare,startle,cords:fringe.cords,
    get pulse(){return beat(0)},get alarm(){return alarm}}
}

export function jellyfish(scene,water){
  return [
    medusa(scene,water,.36,6.55,1.21,.47,.58),
    medusa(scene,water,7.76,5.8,1.13,.356,.428),
    medusa(scene,water,-7.51,5.85,1.19,.309,.718)
  ]
}
