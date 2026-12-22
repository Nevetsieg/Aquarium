import {V,group,rand,clamp,mix,pi,tau,sin,cos,max,min,abs,atan2,exp} from './core.js'
import {model} from './fish-model.js'
const up=new V(0,1,0)
export function shoal(scene,water,bottom=()=>0){
  const root=group(scene,'礁鱼'),list=[]
  function add(k,size,x,y,z,dir,school=-1){
    const a=model(root,k,size)
    a.fish.position.set(x,y,z)
    const phase=rand(0,tau)
    list.push({...a,k,size,school,phase,dir,yaw:dir>0?0:pi,pitch:0,speed:.43*size,turn:0,effort:.5,tailEnergy:.14,
      target:new V(dir*7,y,z),offset:new V(rand(-1.6,1.6),rand(-.7,.7),rand(-.42,.42)),
      flee:0,escape:new V(),watch:new V(),interest:0,peck:0,peckTime:0,nibbles:0,
      vel:new V(),flow:new V(),angular:new Float32Array(13),bend:0,turnAge:2,turnSign:1,burst:0,tailVelocity:0,glide:0,frequency:1,contact:new V(),next:rand(8,15),home:new V(x,y,z)})
  }
  add(0,2.38,-5.64,6.37,1.05,1)
  add(1,1.67,4.52,5.57,.96,-1)
  add(5,1.68,-.68,5.42,.79,-1)
  add(0,1.34,7.36,4.23,1.22,-1)
  add(6,1.22,-3.86,3.52,2.2,1)
  add(2,.55,2.49,2.08,2.04,1)
  add(2,.42,3.78,1.79,2.17,-1)
  add(2,.415,-7.47,2.36,1.9,-1)
  for(let i=0;i<8;i++)add(3,rand(.63,.98),1.42+i*.69,7.1+rand(-.55,.62),rand(-5.27,-1.22),-1,0)
  for(let i=0;i<10;i++)add(4,rand(.52,.81),-8.36+i*.51,rand(6.99,8.36),rand(-6.78,-2.62),1,1)
  add(7,1.42,8.17,6.32,.56,-1)
  add(8,.93,-8.22,4.14,1.81,1)
  add(8,.76,5.63,3.54,1.86,-1)
  for(const [size,x,y,z,dir] of [[.33,2.95,1.68,2.27,-1],[.28,3.28,2.16,2.19,1],[.245,3.43,1.91,2.34,1],[.35,2.1,1.78,2.16,-1],[.29,-7.96,2.17,1.98,1]])
    add(2,size,x,y,z,dir)
  // Each clownfish has a home in the upper half of the living tentacles.
  // Large fish stay near the front, juveniles weave deeper through the disc.
  for(const a of list)if(a.k===2){
    const east=a.home.x>0
    const host=a.host={x:east?3:-7.55,y:east?.81:1.14,z:east?1.35:1.02,r:east?1.43:1.03,h:east?1.18:1.05}
    const lateral=clamp((a.home.x-host.x)*.69,-.69,.69)
    a.home.set(host.x+lateral,host.y+host.h*(.413+.28*a.size-.10*Math.abs(lateral)),host.z+host.r*(.105+.51*a.size))
    a.fish.position.copy(a.home)
    a.target.copy(a.home)
  }
  const f=new V(),l=new V(),q=new V(),d=new V(),p2=new V(),kick=new V()
  let t=0
  function startle(a,hit){
    const p=a.fish.position
    const sign=p.z>1.3?Math.sign(cos(a.yaw)||1):p.z< -5?-Math.sign(cos(a.yaw)||1):Math.sign(hit.z-p.z||1)
    const yaw=a.yaw+sign*2.72
    a.escape.set(clamp(p.x+cos(yaw)*3.6,-8.2,8.2),clamp(p.y+.31+sin(a.phase)*.58,1.51,7.91),clamp(p.z-sin(yaw)*3.6,-7.9,2.47))
    a.flee=2.17;a.burst=1.5;a.turnAge=1.72;a.interest=0;a.peck=0
    a.next=t+1.55
  }
  function move(dt,attention=null,jellies=[]){
    t+=dt
    for(const a of list){
      const {fish,k,phase,size,home,school,target,flow,vel,spine,angular,beat}=a,p=fish.position
      water.sample(p,flow)
      if(a.hits&&k===6)a.retreat=t+2.3
      a.flee=max(0,a.flee-dt);a.peck*=exp(-dt*6.2)
      const food=a.flee?null:attention?.forage(a,dt)
      const curious=a.interest>.25&&!a.flee&&!food
      const graze=!a.flee&&!food&&!curious&&k===6&&t%22<6.2&&!(a.retreat>t)
      if(graze){
        target.set(-2.8+.6*sin(1.62*t),3.12+.31*cos(t*1.71),.18+.16*sin(.69*t))
        a.next=t+.45
      }else if(school>=0){
        let s=school?1:-1,b=t*(school?.145:.139)-(school?1.27:.66)
        target.set(s*6.92*sin(b)+a.offset.x,(school?7.51:6.42)+.45*sin(b*2.35+s)+a.offset.y,-3.96+2.55*cos(b*1.53+s)+a.offset.z)
      }else if(k===8){
        target.set(home.x+1.76*sin(t*.39+phase),home.y+.83*sin(t*.61+phase),1.88+.32*cos(t*.44+phase))
      }else if(k===2){
        const outing=Math.max(0,cos(.403*t+phase))**10
        const reach=.17+.37*size+.19*outing
        target.set(home.x+reach*sin(t*.81+phase)+.091*sin(t*.41+phase*.63),
          home.y+.084*sin(t*.93+phase)+.05*cos(t*.54)+outing*.49,
          home.z+.129*cos(t*.79+phase)+.127*outing)
      }else if(t>a.next||p.distanceTo(target)<1.38){
        a.dir*=-1; a.next=t+rand(10,21)
        target.set(a.dir*rand(5.89,8.25),k===6?rand(2.6,4.5):rand(4.5,7.44),k===6?2.16:rand(-4.83,1.92))
      }
      d.subVectors(a.flee?a.escape:food?food.p:curious?a.watch:target,p)
      const distance=d.length()
      d.normalize().multiplyScalar(a.flee?3.7:food?2:curious?1.34:k===2?.48:school>=0?1.13:.64*size)
      d.addScaledVector(flow,k===2?-.21:-.45).addScaledVector(a.contact,k===2?.79:1.9)
      a.contact.multiplyScalar(exp(-6*dt))
      for(const b of list)if(b!==a){
        q.subVectors(p,b.fish.position)
        const r=q.length(),gap=(size+b.size)*.41
        if(r<gap)d.addScaledVector(q,(gap-r)*2.65/max(.025,r))
        if(school>=0&&b.school===school&&r<2)d.addScaledVector(b.vel,.052)
      }
      // Look one stroke ahead. Give the pulsing bell and its oral arms
      // room to drift across a fish's route, including during a turn.
      for(const jelly of jellies){
        q.subVectors(p,jelly.root.position).addScaledVector(vel,.46).addScaledVector(jelly.velocity,-.46)
        q.y+=clamp(-q.y,0,jelly.r*2.7)
        const gap=jelly.r*1.35+.46*size+.18,dist=q.length()
        if(dist<gap)d.addScaledVector(q,3.8*(gap-dist)/max(dist,.05))
      }
      const nesting=k===2&&!food&&!curious&&!a.flee
      const low=k===6||k===8
      const floor=k===2?a.host.y+.255*a.host.h:k===6||k===8?2.28:mix(4.71+.86*exp(-((p.x+4.8)**2)*.49),3.05,clamp((p.z-.65)/1.2))
      const ahead=bottom(p.x+vel.x*.64,p.z+vel.z*.64,.22*size)
      const clearance=ahead+size*a.halfHeight+.15-p.y-(graze?.68:0)
      if(clearance>0){
        d.y+=2.6*clearance
        if(p.z<2.08)d.z+=1.75*clearance
      }
      if(low&&!graze&&!a.flee&&!food&&!curious)d.z+=max(0,1.71-p.z)*4
      d.y+=max(0,floor+(nesting?.056:.37)-p.y)*2.8-max(0,p.y-7.94)*3
      d.z+=max(0,-7.53-p.z)*2.7-max(0,p.z-2.23)*3.1
      d.x-=Math.sign(p.x)*max(0,abs(p.x)-7.56)*2.55
      d.y+=.078*sin(phase+t*1.45)
      const desired=atan2(-d.z,d.x),err=atan2(sin(desired-a.yaw),cos(desired-a.yaw))
      const rate=a.flee?4.13:k===2?3.25:school>=0?2.68:1.91
      a.turnAge+=dt
      if(abs(err)>1.32&&a.turnAge>1.3){
        a.turnAge=0;a.turnSign=Math.sign(err);a.burst=1
      }
      a.burst*=exp(-dt*2.7)
      a.turn+= (clamp(err*3.1,-rate,rate)-a.turn)*(1-exp(-6*dt))
      a.yaw+=a.turn*dt
      const tilt=(curious||food)?.81:.46
      a.pitch+= (clamp(atan2(d.y,max(.18,Math.hypot(d.x,d.z))),-tilt,tilt)-a.pitch)*(1-exp(-(curious?6:3)*dt))
      f.set(cos(a.yaw)*cos(a.pitch),sin(a.pitch),-sin(a.yaw)*cos(a.pitch))
      l.crossVectors(f,up).normalize()
      const cruise=(k===2?.165+.29*size:school>=0?.94:.56*size)*(.85+.16*sin(phase+t*.98)+.24*a.burst)
      const pace=a.flee?1.04+cruise*1.16:food?cruise*1.6+.34:curious?.28+cruise*.54:cruise
      const approach=curious||food?clamp((distance-size*.43)*2.3,.01,1):clamp(distance*1.62,.35,1.14)
      const drive=pace*(.42+.58*max(0,cos(err)))*approach+max(0,-flow.dot(f))*.42
      // Beat envelope is controlled by effort. Oscillatory tail velocity contributes thrust.
      const load=clamp((drive-a.speed)/size,-.46,.65)
      const coast=clamp(3.9*(sin(t*1.63+phase)-.74))*(1-a.burst)*clamp(1.3-abs(err))
      a.glide+=(coast-a.glide)*(1-exp(-7.3*dt))
      const effort=drive/size+.75*load+.58*a.burst+.096*abs(a.turn)
      a.effort+=(clamp(effort*(1-.59*a.glide),.12,1.84)-a.effort)*(1-exp(-6.3*dt))
      const relativeTail=a.tailVelocity-flow.dot(l)*.13/size
      a.tailEnergy+=(relativeTail*relativeTail-a.tailEnergy)*(1-exp(-3*dt))
      const thrust=1.38*(.76*drive*drive+.24*size*size*min(1.8,a.tailEnergy*1.14))
      const drag=1.38*a.speed*abs(a.speed)
      a.speed+=dt*(thrust-drag)/(.55*size)
      if(curious||food)a.speed+=(drive-a.speed)*(1-exp(-dt*3.6))
      if(curious&&distance<size*.77+.28&&t>a.peckTime&&abs(err)<.53){
        a.peck=1;a.peckTime=t+rand(1.75,4.27);a.nibbles++
      }
      q.copy(f).multiplyScalar(a.speed+.62*a.peck).addScaledVector(flow,nesting?.26:curious?.22:.76)
      if(nesting){
        // Station keeping with the pectoral fins when current or contact
        // nudges the fish out of the host. Disturbance still wins over cover.
        q.addScaledVector(p2.subVectors(target,p).clampLength(0,1.2),.73)
      }
      vel.lerp(q,1-exp(-dt*(6.8+1/size)))
      p.addScaledVector(vel,dt)
      p.x=clamp(p.x,-9.77+size*.5,9.77-size*.5);p.z=clamp(p.z,-8.7+size*.5,2.73-size*.45*abs(f.z));p.y=clamp(p.y,floor,8.41)
      const obstacle=bottom(p.x,p.z,.125*size)+size*a.halfHeight
      if(p.y<obstacle&&!graze){p.z=clamp(p.z+dt*1.1,-8.24,2.53);p.y+=min(dt*.67,obstacle-p.y)}
      // Inertial turn. A preparatory C-bend passes caudally, then reverses briefly
      // into an S during the push-off. Joint angles are local differences of tangents.
      const bones=a.rig.bones,age=a.turnAge
      a.frequency=.49+1.55*a.effort+.19*abs(a.turn)+.29*a.burst
      beat.value+=dt*a.frequency*tau
      const phaseNow=beat.value
      const start=a.turnSign*exp(-((age-.17)**2)/.022)
      a.bend+=(clamp(-a.turn*.43-.71*start,-1.47,1.47)-a.bend)*(1-exp(-10*dt))
      fish.rotation.set(-a.turn*.108+.022*sin(phaseNow),a.yaw+.026*sin(phaseNow+.5)+.11*start,a.pitch+.012*sin(phaseNow*.53),'YZX')
      p2.copy(p).addScaledVector(f,-.44*size)
      const side=water.sample(p2,q).dot(l)-vel.dot(l)*.62
      let x=a.anchor,z=0,previousAngle=0
      const dl=(a.anchor-a.base)/12
      const oldZ=spine[12].z
      for(let j=1;j<=12;j++){
        const w=j/12,osc=sin(phaseNow-4.56*w)
        const muscle=osc*(.186+.44*a.effort)*w**1.42*(1-.69*a.glide)
        const switchback=.86*a.turnSign*exp(-((age-.24-.28*w)**2)/.019)
        const bend=muscle+(a.bend+switchback)*w**1.18+.16*side*w*w
        angular[j]+=dt*((724-195*w)*(bend-spine[j].x)-(31-6.2*w)*angular[j])
        spine[j].x=clamp(spine[j].x+dt*angular[j],-1.6,1.6)
        const angle=spine[j].x
        bones[j].rotation.y=angle-previousAngle
        bones[j].rotation.z=.012*w*sin(phaseNow*.63-3*w)
        previousAngle=angle
        x-=dl*cos(angle);z+=dl*sin(angle)
        spine[j].y=x;spine[j].z=z
      }
      a.tailVelocity=(z-oldZ)/dt
      bones[a.tailJoint].rotation.y=clamp(.288*sin(phaseNow-5.9)-.035*angular[12],-.65,.65)
      bones[a.jaw].rotation.z=-.048*(1+sin(phaseNow*.58))-.29*a.peck
      for(let j=0;j<2;j++){
        const sign=j?-1:1,stroke=sin(phaseNow*1.27+j*.29)
        bones[a.sockets[j]].rotation.y=sign*(.13+.23*stroke+.12*a.glide+.067*sign*a.turn)
        bones[a.sockets[j]].rotation.z=.11*cos(phaseNow*1.27+j*.29)
        bones[a.pelvic[j]].rotation.y=sign*(.12+.071*stroke)
      }
      const sub=water.precision===2?2:1
      for(let j=0;j<sub;j++)a.membranes.step(dt/sub,a,side,flow.y-vel.y)
      p2.copy(p).addScaledVector(f,(x-.1)*size).addScaledVector(l,z*size)
      kick.copy(f).multiplyScalar(-a.speed).addScaledVector(l,-a.tailVelocity*size*.49).multiplyScalar(dt*.83*size)
      water.kick(p2,kick,.19+size*.1)
    }
  }
  return {move,list,startle}
}
