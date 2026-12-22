import {V,T,pi,tau,sin,cos,sqrt,mix,min,max,clamp,abs,rgb} from './core.js'
import {Rig} from './rig.js'
import {prawn,pleopods,blueShell} from './prawn.js'
import {Anatomy,crust} from './anatomy.js'
const up=new V(0,1,0),lateral=new V(0,0,1)
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
function limbs(rig,shape,shrimp,base,shell){
  const legs=[]
  for(const s of [-1,1])for(let i=0;i<4;i++){
    const a=i/3-.5
    const hip=shrimp?new V(.166-.065*i,-.029+.003*i,s*.043):new V(s*(.154-.041*a*a),-.023,a*.235)
    const out=shrimp?new V(-a*1.13,0,s).normalize():new V(s,0,a*1.13).normalize()
    const l1=shrimp?.155:.26,l2=shrimp?.176:.239
    const knee=hip.clone().addScaledVector(out,l1)
    const ankle=knee.clone().addScaledVector(out,l2)
    const tip=ankle.clone().addScaledVector(out,shrimp?.056:.098)
    const j0=rig.joint('步足 '+legs.length+' · 长节',hip,base)
    const j1=rig.joint('腕节',knee,j0),j2=rig.joint('指节',ankle,j1)
    const radius=shrimp?.0068:.027
    for(const [joint,p,q,width] of [[j0,hip,knee,1],[j1,knee,ankle,.68],[j2,ankle,tip,.42]]){
      const r=radius*width
      const part=shrimp?11:0
      shape.oval(joint,p,[r*1.11,r*1.08,r*1.12],shell,part,14,9)
      const band=p.clone().lerp(q,shrimp?.68:.75)
      shape.segment(joint,p,band,r,r*.79,shrimp?(j0===joint?'#3d8bce':'#81c2ee'):shell,part,7,12,.21)
      shape.segment(joint,band,q,r*.82,joint===j2?.0007:r*.57,shrimp?(joint===j2?'#b4dff2':shell):joint===j2?'#23252c':'#a9aca1',part,5,12)
      if(shrimp&&joint!==j0)for(let k=0;k<6;k++){
        const w=p.clone().lerp(q,.16+k*.135)
        shape.segment(joint,w,w.clone().addScaledVector(out,.011).add(new V(-.009,.003,s*.003)),.00093,.00016,'#a4d8f8',12,2,5)
      }
      if(!shrimp)for(let k=0;k<4;k++){
        const w=p.clone().lerp(q,.19+k*.14)
        shape.segment(joint,w,w.clone().add(new V(.008*s,.035*width,.005)),.006*width,.0008,'#a9c5be',2,3,7)
      }
    }
    const foot=hip.clone().addScaledVector(out,shrimp?.184:.343)
    foot.y=0
    legs.push({hip,foot,out,shrimp,l1,l2,l3:ankle.distanceTo(tip),j0,j1,j2,phase:((s>0?.5:0)+i*.47)%1,
      world:new V(),target:new V(),grounded:false,error:0})
  }
  return legs
}
const delta=new V(),aim=new V(),pole=new V(),joint=new V(),shin=new V(),digit=new V()
const qa=new T.Quaternion(),qb=new T.Quaternion(),qc=new T.Quaternion()
// Closed form two-link IK to the ankle. A terminal dactyl places the tip at the
// planted world-space contact. Each relative rotation cancels its parent orientation.
function solve(leg,rig,target){
  const {hip,out,l1,l2,l3,j0,j1,j2}=leg
  digit.copy(out).multiplyScalar(.38).addScaledVector(up,-1).setLength(l3)
  shin.copy(target).sub(digit)
  delta.subVectors(shin,hip)
  const d=clamp(delta.length(),abs(l1-l2)+.0001,l1+l2-.0001)
  aim.copy(delta).normalize()
  pole.copy(up)
  if(leg.shrimp) pole.x=-.89+.73*out.x
  pole.addScaledVector(aim,-pole.dot(aim)).normalize()
  const a=(l1*l1-l2*l2+d*d)/(2*d)
  joint.copy(hip).addScaledVector(aim,a).addScaledVector(pole,sqrt(max(0,l1*l1-a*a)))
  qa.setFromUnitVectors(out,delta.subVectors(joint,hip).normalize())
  qb.setFromUnitVectors(out,delta.subVectors(shin,joint).normalize())
  qc.setFromUnitVectors(out,digit.normalize())
  rig.bones[j0].quaternion.copy(qa)
  rig.bones[j1].quaternion.copy(qa).invert().multiply(qb)
  rig.bones[j2].quaternion.copy(qb).invert().multiply(qc)
  leg.error=abs(joint.distanceTo(shin)-l2)
}
function crab(rig,g,base,tint){
  const shell=rgb(tint)
  g.oval(base,new V(0,.026,0),[.221,.115,.179],shell,0,56,30,(p,u,v,c)=>{
    p.x*=1+.053*cos(14*tau*u)*sin(v*pi)
    p.z*=1+.029*cos(18*tau*u)
    p.y+=.014*sin(u*4*pi)*sin(v*tau)
    return c.clone().lerp(rgb('#adbaa2'),clamp(.19-v)*2.7+.17*sin(15*u)**4)
  })
  g.oval(base,new V(0,-.04,0),[.17,.063,.149],'#b1ad96',0)
  for(let i=0;i<100;i++){
    const a=i*2.3999,r=sqrt((i+.5)/100)
    const pos=new V(.205*r*cos(a),.024+.115*sqrt(1-r*r),.161*r*sin(a))
    const b=.006+.005*(.5+.5*cos(i*27))
    g.oval(base,pos,[b*1.45,b,b],i%4?tint:'#c1ba93',0,9,6)
  }
  // Carapace ridges, short mouth brushes and the small pair of antennules
  // sit behind the chelae and remain visible when an arm lifts to feed.
  const brushes=[]
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      const origin=new V(s*(.012+.012*i),-.043+i*.012,.16)
      const brush=rig.joint('颚足',origin,base)
      brushes.push({brush,s,i})
      const q=origin.clone().add(new V(-.011*s,-.024,.048-.003*i))
      g.segment(brush,origin,q,.013,.008,'#707256',0,6,9)
      for(let j=0;j<4;j++)g.segment(brush,q,q.clone().add(new V(s*(.009-j*.004),-.019,.019+.003*j)),.003,.0004,'#d4d1aa',2,3,6)
    }
    const a=new V(.034*s,.065,.158)
    const b=a.clone().add(new V(.021*s,.039,.037))
    const antennule=rig.joint('小触角',a,base)
    brushes.push({brush:antennule,s,i:5})
    g.segment(antennule,a,b,.006,.003,tint,0)
    g.segment(antennule,b,b.clone().add(new V(.032*s,.012,.08)),.003,.0005,'#c5d5c3',2)
    for(let j=0;j<13;j++){
      const p=new V(.019*s+s*.012*j,.11-.00031*j*j+.004*cos(j*2.7),.095+.022*cos(.24*j))
      g.oval(base,p,[.008,.007,.0085],j%4?'#faf0cf':'#a4a185',0,8,7)
    }
  }
  const arms=[],eyes=[]
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      const p=new V(.177*s,.035,-.086+i*.038)
      g.segment(base,p,p.clone().add(new V(.063*s,.039,-.012)),.028,.002,'#525b4b')
    }
    const stalk=new V(.083*s,.076,.134),tip=new V(.106*s,.149,.174)
    const eye=rig.joint('眼柄',stalk,base);eyes.push(eye)
    g.segment(eye,stalk,tip,.018,.024,'#76775d')
    g.oval(eye,tip,[.022,.025,.02],'#1b0807',1)
    const shoulder=new V(.136*s,0,.088),elbow=new V(.272*s,-.038,.207),palm=new V(.191*s,-.001,.293)
    const arm=rig.joint('螯足',shoulder,base),hand=rig.joint('掌节',elbow,arm)
    const hinge=rig.joint('活动指',palm,hand)
    arms.push({arm,hand,hinge,s})
    g.segment(arm,shoulder,elbow,.039,.037,tint,0,10,20,.43)
    g.oval(hand,elbow,[.05,.05,.058],'#485748')
    g.segment(hand,elbow,palm,.051,.056,'#4a615a',0,13,22,.58)
    g.oval(hand,palm,[.085,.082,.059],tint,0,30,18)
    for(const side of [1,-1]){
      const root=side>0?hinge:hand
      const points=[palm.clone(),new V(.13*s,.012+side*.044,.327),new V(.068*s,.013+side*.049,.355),new V(.036*s,.017+side*.023,.369)]
      g.sweep(points,()=>root,v=>.035*(1-v**1.5)+.003,(u,v)=>rgb(v>.66?'#2b2838':'#818e89'),0,20,16)
      for(let j=0;j<4;j++){
        const p=points[1].clone().lerp(points[2],.24*j)
        g.segment(root,p,p.clone().add(new V(-.014*s,-side*.031,0)),.01,.001,'#e3dcc1')
      }
    }
  }
  return {arms,eyes,brushes}
}
function crabPaddles(rig,g){
  const paddles=[]
  for(let i=0;i<5;i++)for(const side of [-1,1]){
    const p=new V(.046*side,-.074,.066-i*.038)
    const b=rig.joint('腹足 '+i,p,0)
    paddles.push({b,i,side})
    const len=.066
    for(const d of [-1,1]){
      const q=p.clone().add(new V(d*.012,-len,-.021))
      g.segment(b,p,q,.007,.003,'#7e8d7e',0,6,9)
      g.oval(b,q.clone().lerp(p,.29),[.016,len*.37,.009],'#938fa2',4,15,9)
      for(let k=0;k<5;k++){
        const a=q.clone().lerp(p,.13*k)
        g.segment(b,a,a.clone().add(new V(-.022,-.019,d*.009)),.0021,.0003,'#e1ddc2',2,2,6)
      }
    }
  }
  return paddles
}
function animal(scene,ground,water,shrimp,x,z,size,phase,tint){
  const rig=new Rig(scene,shrimp?'蓝晶虾':'珊瑚蟹'),root=rig.root,g=new Anatomy()
  const base=rig.joint('甲壳',new V())
  const info=shrimp?prawn(rig,g,base,tint):crab(rig,g,base,tint)
  const legs=limbs(rig,g,shrimp,base,tint),paddles=shrimp?pleopods(rig,g,info):crabPaddles(rig,g)
  rig.attach(g,shrimp?blueShell:crust,shrimp?'蓝晶虾 · 头胸甲、六节腹甲和尾扇':'甲壳、双螯和步足')
  root.scale.setScalar(size)
  const pos=new V(),old=new V(),velocity=new V(),target=new V(),fwd=new V(),mixPoint=new V()
  const state={rig,root,legs,paddles,velocity,size,shrimp,swim:0,frequency:0,clock:0,ground,planted:0,
    alarm:-10,jump:0,guard:0,interest:0,watch:new V(),startle(){this.alarm=this.clock}}
  const rate=shrimp?.57:.47,range=shrimp?.754*size:.61
  // Shrimp move rostrum first. Both turns curve toward the reef so that the
  // long antennae can turn clear of the front glass. Evaluate the identical
  // trajectory for body and future foot anchors, including mid-turn stance.
  function pathAt(t,p){
    const u=t*rate+phase,s=sin(u),c=cos(u)
    if(!shrimp){
      p.set(x+range*s,0,z+.048*cos(t*.65+phase))
      return .18*sin(t*.51+phase)
    }
    const b=.318,depth=.15*range
    p.set(x+range*s*(1+b*c*c),0,z+depth*sin(2*u))
    const dx=range*c*(1+b-3*b*s*s),dz=2*depth*cos(2*u)
    return Math.atan2(-dz,dx)
  }
  const flow=new V(),drift=new V(),relative=new V(),wake=new V()
  let stroke=0,sweep=1,stream=0
  const swimBase=ground(x,z)+size*(shrimp?.169:.193)+(shrimp?.88:.38)
  // Sample the sand in the animal's heading, keeping both feeding arms in
  // reach while allowing the pleon to climb a ridge independently of the feet.
  const sensor=new V(),zero=new V()
  function clearance(id,tip,margin){
    sensor.copy(tip)
    let b=rig.bones[id]
    while(b.isBone){
      sensor.applyQuaternion(b.quaternion).add(b.position)
      b=b.parent
    }
    sensor.multiplyScalar(size).applyQuaternion(root.quaternion).add(pos)
    return max(0,(ground(sensor.x,sensor.z)-sensor.y)/size+margin)
  }
  function avoidSand(){
    // The wrist corrects through the long carpal lever. Check both fingers
    // because the movable finger can be the lower one in mid-pinch.
    for(const {brush,lower,chela,pinch,tip,fixed} of info.hands){
      if(brush)continue
      for(let j=0;j<3;j++){
        const lift=max(clearance(pinch,tip,.008),clearance(chela,fixed,.008))
        if(lift<.0002)break
        rig.bones[lower].rotation.z+=min(.33,lift*4.74)
      }
    }
    for(const {ids,i} of info.feelers){
      if(i===1)continue
      for(let j=0;j<2;j++){
        let tilt=0
        for(let k=5;k<ids.length;k++){
          const reach=rig.bind[ids[k]].x-rig.bind[ids[0]].x
          tilt=max(tilt,clearance(ids[k],zero,.013)/max(.08,reach))
        }
        if(tilt<.001)break
        rig.bones[ids[0]].rotation.z+=tilt*1.14
      }
    }
    for(let j=0;j<2;j++){
      let bend=0
      for(const {b,tip,i} of paddles) bend=max(bend,clearance(b,tip,.016)/(.084+i*.063))
      for(const {fin,i,tip} of info.fans) bend=max(bend,clearance(fin,tip,i?.026:.014)/.5)
      if(bend<.0002)break
      rig.bones[info.abdomen[0]].rotation.z-=min(.167,bend*1.14)
    }
  }
  function move(t,dt){
    const cycle=(t+phase*2.6)%23
    const since=t-state.alarm
    const jump=state.jump=shrimp&&since>0&&since<1.23?sin(pi*(since/1.23)**.69)**2:0
    const guard=state.guard=shrimp?0:smooth(since/.43)*(1-smooth((since-2.37)/1.24))
    const swimming=smooth((cycle-12)/1.69)*smooth((17.86-cycle)/1.75)
    const fly=max(swimming,smooth(jump*2.9))
    // The projected footfalls are anchored on the bed. In the water column
    // we blend towards a depth target, with bounded inertial drift in the current.
    const yaw=pathAt(t,pos)
    const deltaYaw=yaw-root.rotation.y
    const turn=t===0?0:Math.atan2(sin(deltaYaw),cos(deltaYaw))/dt
    let bodyY=ground(pos.x,pos.z)+size*(shrimp?.169:.193),pitch=0
    if(shrimp){
      const sample=(x,s)=>ground(pos.x+(x*cos(yaw)+s*sin(yaw))*size,pos.z+(s*cos(yaw)-x*sin(yaw))*size)
      const front=(sample(.34,.057)+sample(.34,-.057))*.5
      const rear=(sample(-.50,.057)+sample(-.50,-.057))*.5
      pitch=clamp(Math.atan2(front-rear,.84*size),-.18,.18)*(1-fly)
      bodyY=max(bodyY,front+(.145-.34*sin(pitch))*size,rear+(.145+.5*sin(pitch))*size)
      for(const x of [-.11,-.26,-.37]){
        bodyY=max(bodyY,max(sample(x,.04),sample(x,-.04))+size*(.14-x*sin(pitch)))
      }
    }
    pos.y=mix(bodyY,swimBase+(.041*cos(t*3+phase)+.026*sin(t*1.27)),swimming)
    if(jump>.00001){
      pos.y+=jump*(.76-.24*swimming)
      pos.x-=cos(yaw)*jump*.22;pos.z+=sin(yaw)*jump*.22
      pitch+=.19*jump
    }
    if(water){
      water.sample(t>0?root.position:pos,flow)
      drift.addScaledVector(flow,fly*dt*.61).multiplyScalar(Math.exp(-dt*1.4)).clampLength(0,.27)
      drift.z=clamp(drift.z,-.12,.08)
      pos.addScaledVector(drift,fly)
    }
    const liftHeight=pos.y-bodyY
    if(t===0)old.copy(pos)
    velocity.subVectors(pos,old).multiplyScalar(1/dt);old.copy(pos)
    root.position.copy(pos);root.rotation.set(0,yaw,pitch)
    state.swim=fly
    relative.copy(velocity).addScaledVector(flow,-fly)
    const speed=Math.hypot(relative.x,relative.z,relative.y*.53)
    const longitudinal=relative.x*cos(yaw)-relative.z*sin(yaw)
    const across=flow.z*cos(yaw)+flow.x*sin(yaw)
    stream+=(clamp(across,-1,1)-stream)*(1-Math.exp(-dt*5.2))
    if(abs(longitudinal)>.028)sweep+=(Math.sign(longitudinal)-sweep)*(1-Math.exp(-dt*9))
    state.frequency=mix(.81+speed*2.1,3.8+min(3.65,speed*4.4),fly)
    stroke+=tau*state.frequency*dt
    state.sweep=sweep
    if(water&&fly>.01){
      wake.copy(relative).multiplyScalar(-1).addScaledVector(up,-.24)
      wake.multiplyScalar(dt*fly*(.41+.22*sin(stroke)))
      water.kick(pos,wake,.225)
    }
    const cycleRate=shrimp?2.16:1.04
    state.planted=0
    for(const leg of legs){
      const w=t*cycleRate+leg.phase,k=Math.floor(w),v=w-k,stance=.65
      const at=(k+.5*stance-leg.phase)/cycleRate
      function plant(at,p){
        const angle=pathAt(at,p)
        fwd.copy(leg.foot).multiplyScalar(size).applyAxisAngle(up,angle)
        p.add(fwd);p.y=ground(p.x,p.z)+.0003
      }
      plant(at,target)
      if(v>stance){
        const lift=(v-stance)/(1-stance)
        plant(at+1/cycleRate,mixPoint)
        target.lerp(mixPoint,smooth(lift))
        target.y=max(target.y,ground(target.x,target.z))+(shrimp?.045:.068)*size*sin(pi*lift)
      }
      leg.grounded=v<=stance&&fly<.0001
      if(leg.grounded)state.planted++
      leg.world.copy(target)
      leg.target.copy(target).sub(pos).applyAxisAngle(up,-yaw).multiplyScalar(1/size)
      leg.target.y+=liftHeight/size
      if(shrimp)leg.target.applyAxisAngle(lateral,-pitch)
      const tuck=delta.copy(leg.hip).addScaledVector(leg.out,shrimp?.118:.38)
      tuck.y=-.11-.044*sin(stroke+leg.phase*tau)
      if(shrimp)tuck.x-=.113
      leg.target.lerp(tuck,fly)
      solve(leg,rig,leg.target)

    }
    for(const {b,i,side} of paddles){
      const flap=sin(stroke-i*.86*sweep+side*.16)
      const amp=(.13+.19*min(speed,1)+.67*fly)*flap
      rig.bones[b].rotation.set(shrimp?.13*side:amp*sweep,.14*fly*side,shrimp?amp*sweep-.135:.14*side)
    }
    if(shrimp){
      info.abdomen.forEach((b,i)=>{
        rig.bones[b].rotation.z=-.007+.012*sin(t*2.4+i*.52)+fly*(.072*sin(stroke*.51-i*.39)-.061*sweep)+.23*jump*cos(since*4.28)
        rig.bones[b].rotation.y=.017*sin(t*2.1-i*.27)+.029*stream-clamp(turn,-3,3)*.035
      })
      for(const {fin,i} of info.fans){
        const flare=.035*sin(t*3.1+i*.36)+fly*(.081+.046*cos(stroke*.51))
        rig.bones[fin].rotation.set(.045*stream+.04*i*sin(t*2.1),i*flare,.057*cos(t*3.75+i*.38)+fly*.167*sin(stroke*.51-1.6))
      }
      for(const {s,brush,i,upper,lower,chela,pinch} of info.hands){
        if(brush){
          rig.bones[brush].rotation.z=.28*sin(t*15+i*.55+s)
          rig.bones[brush].rotation.y=s*.15*sin(7*t+i)
        }else{
          const a=t*5.2+phase+s*1.04
          rig.bones[upper].rotation.y=s*.16*cos(a)
          rig.bones[upper].rotation.z=.21*sin(a-.8)
          rig.bones[lower].rotation.z=.159*sin(a)+.11+fly*.32
          rig.bones[chela].rotation.z=.226*cos(a-.3)
          rig.bones[pinch].rotation.z=.165*(sin(a*2)-.76)
        }
      }
      for(const {ids,side,i} of info.feelers)ids.forEach((b,j)=>{
        rig.bones[b].rotation.y=.044*side*sin(t*2.4+i+j*.23)-.081*stream*(.38+j*.09)-clamp(turn,-3,3)*.012
        rig.bones[b].rotation.z=.029*sin(t*(1.9+i*.14)-j*.41+side)+.038*clamp(flow.y,-.32,.32)+.054*state.interest*clamp(state.watch.y-pos.y,-1,1)
      })
      if(fly<.17)avoidSand()
    }else{
      for(const {brush,i,s} of info.brushes){
        rig.bones[brush].rotation.x=.34*sin(t*(i===5?4.7:8.5)+i*.46+s)
        rig.bones[brush].rotation.y=s*.14*cos(t*4.3+i*.93)
      }
      for(const {arm,hand,hinge,s} of info.arms){
        rig.bones[arm].rotation.x=-.088-.145*sin(t*1.73+s)-fly*.21-guard*.96
        rig.bones[arm].rotation.z=s*.63*guard
        rig.bones[hand].rotation.y=s*(.18*cos(t*2.13+s)+guard*.48)
        rig.bones[hand].rotation.x=-guard*.24
        rig.bones[hinge].rotation.z=-s*(.24+.23*sin(t*3.67+s)+.37*guard)
      }
    }
    info.eyes.forEach((b,i)=>{
      rig.bones[b].rotation.x=.19*sin(t*1.67+i)-.29*state.interest*clamp(state.watch.y-pos.y,-1,1)
      rig.bones[b].rotation.y=state.interest*.46*clamp(state.watch.x-pos.x,-1,1)
    })
    state.clock=t
  }
  state.move=move;move(0,1/60)
  return state
}
export function crustaceans(scene,ground,water=null){
  return [
    animal(scene,ground,water,false,-5.39,2.52,1.08,.12,'#59715a'),
    animal(scene,ground,water,false,4.52,2.51,.91,2.45,'#5b6352'),
    animal(scene,ground,water,true,-8.19,2.255,.469,.55,'#267dcc'),
    animal(scene,ground,water,true,.12,2.307,.435,3.65,'#2675cd'),
    animal(scene,ground,water,true,8.52,2.28,.396,1.48,'#3389d3'),
    animal(scene,ground,water,true,-4.13,2.43,.388,2.38,'#397fc9'),
    animal(scene,ground,water,true,-1.02,2.095,.346,1.04,'#3b91dc'),
    animal(scene,ground,water,true,1.45,2.34,.414,5.47,'#2064b4'),
    animal(scene,ground,water,true,-.16,-1.18,.402,4.87,'#2d7cc8')
  ]
}
