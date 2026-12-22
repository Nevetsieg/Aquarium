import {T,V,Shape,group,mesh,shader,rgb,sin,cos,min,max,sqrt,clamp,tau,pi,mix,noise,exp} from './core.js'
import {Rig,blend} from './rig.js'
import {moraySkin} from './moray-skin.js'
import {Anatomy,crust} from './anatomy.js'
const caveLocation=new V(-4.81,2.77,.68)
export function grotto(scene){
  // Flaring live-rock aperture, fading into the deep rear of the crevice.
  const rock=group(scene,'礁山石窟',...caveLocation.toArray())
  const tunnel=new Shape()
  const profile=[[.04,-.23],[.41,-.19],[.59,.01],[.67,.31],[.73,.49],[.84,.55],[1.09,.49],[1.34,.23],[1.61,-.04],[1.79,-.56]]
  tunnel.patch(208,88,(u,v)=>{
    const f=tau*u,l=cos(f),k=sin(f),q=v*8.9999,i=q|0
    const a=profile[i],b=profile[i+1],m=noise(4*l,4*k,3*v)-.5
    let r=mix(a[0],b[0],q-i)*(1+.17*m+.075*sin(f*5)+.057*sin(f*11))
    const z=mix(a[1],b[1],q-i)+.19*m+.043*sin(f*7)+.042*sin(f*16)+.036*(noise(l*19,k*19,12*v)-.5)
    const p=new V(.719*r*l,.508*r*k,z)
    return [p,rgb('#97789b').multiplyScalar(.061+.96*clamp((v-.23)/.33)),u,v]
  },true)
  const mat=shader(`
    vec3 surface=coating(L*1.12,n,vec2(1.));
    c*=.28+surface*1.05;
    c*=.81+.38*noise3(P*37.);
    c*=.38+.69*smoothstep(.22,.58,U.y);
    gl_FragColor=vec4(lit(c,n,.037,.023,lightMask(P)),1.);
  `)
  mesh(rock,tunnel.geo(),mat,'石窟岩壁')
}
export function morayEel(scene,water){
  const rig=new Rig(scene,'蜂巢海鳝'),g=new Anatomy()
  const pts=[
    [-.15,-.15,-1.65],[-.81,.01,-1.16],[-1.28,-.38,-.74],[-1.13,-.61,-.31],
    [-.63,-.69,.06],[-.21,-.51,.03],[-.43,-.23,-.14],[-.28,-.047,.31],
    [.031,-.072,.66],[.389,.031,.89],[.775,.157,.948],[1.119,.174,.954]
  ].map(p=>new V(...p))
  const line=new T.CatmullRomCurve3(pts),count=32
  const path=line.getSpacedPoints(count-1)
  path.forEach((p,i)=>rig.joint(i===count-1?'颅骨':'鳗椎 '+i,p,i-1))
  const skull=count-1,origin=path[skull]
  const at=(x,y,z)=>origin.clone().add(new V(x,y,z))
  const jaw=rig.joint('海鳝下颌',at(.029,-.035,0),skull)
  moraySkin(g,line,count,origin,jaw)
  rig.attach(g,crust,'海鳝、背鳍、鼻管和双颌')
  rig.root.position.copy(caveLocation)
  const flow=new V(),head=new V(),toward=new V()
  // Slide the vertebrae down the existing burrow instead of scaling the eel.
  const beyond=line.getTangentAt(0).multiplyScalar(line.getLength())
  const slides=Array.from({length:49},(_,j)=>path.map((p,i)=>{
    const u=i/(count-1)-.294*j/48
    return u<0?path[0].clone().addScaledVector(beyond,u):line.getPointAt(u)
  }))
  const response={hide:0,at:-10,time:0,interest:0,watch:new V(),startle(){this.at=this.time}}
  function ease(t){const u=clamp(t);return u*u*(3-2*u)}
  function move(t){
    response.time=t
    const age=t-response.at
    const retreat=ease(age/1.94)*(1-ease((age-3.86)/4.21))
    const dt=clamp(t-(response.prev||0),0,.09)
    response.prev=t
    response.hide+=clamp(retreat-response.hide,-dt*.46,dt*.81)
    const withdrawnAmount=response.hide
    const sample=origin.clone().add(caveLocation)
    water.sample(sample,flow)
    const previous=toward.set(0,0,0)
    const pose=withdrawnAmount*48,frame=min(47,Math.floor(pose))
    for(let i=0;i<count;i++){
      const b=rig.bones[i]
      b.position.lerpVectors(slides[frame][i],slides[frame+1][i],pose-frame)
      const x=b.position.x,y=b.position.y,z=b.position.z
      b.position.sub(previous)
      previous.set(x,y,z)
    }
    const watching=response.interest*(1-withdrawnAmount)
    toward.subVectors(response.watch,head)
    for(let i=17;i<count;i++){
      const v=(i-17)/14
      const b=rig.bones[i]
      b.rotation.y=(.043*sin(t*.79-i*.347)+.014*flow.z)*v*(1-withdrawnAmount)
      b.rotation.z=(.034*cos(t*1.01-i*.298)+.008*flow.y)*v*(1-withdrawnAmount)
      if(i>=28){
        b.rotation.y+=-.173*withdrawnAmount+clamp(Math.atan2(-toward.z,toward.x),-.56,.56)*.23*watching
        b.rotation.z+=clamp(toward.y,-.89,.89)*.11*watching
      }
    }
    rig.bones[jaw].rotation.z=(-.106-.088*sin(2.42*t+.38*sin(.86*t))-.088*max(0,sin(.67*t))**7)*(1-.83*withdrawnAmount)-.16*watching*max(0,cos(t*3.1))**12
    rig.root.updateWorldMatrix(true,true)
    head.set(.11,0,0).applyMatrix4(rig.bones[skull].matrixWorld)
  }
  move(0)
  return Object.assign(response,{rig,head,jaw,move})
}
export function cucumber(scene,ground,x,z,size,phase,tint){
  const rig=new Rig(scene,'刺参'),g=new Anatomy(),N=18
  const axis=v=>new V(v-.5,.013*sin(5*v),.061*sin(pi*v))
  for(let i=0;i<N;i++)rig.joint('体壁 '+i,axis(i/(N-1)),i-1)
  const radius=v=>.122*max(.000001,sin(v*pi))**.35*(.97+.045*sin(v*95)+.025*cos(v*131))
  function position(v,f){
    const r=radius(v)
    return axis(v).add(new V(0,sin(f)*r,cos(f)*r))
  }
  g.surface(54,130,(u,v)=>{
    const p=position(v,u*tau)
    p.y+=.007*(noise(p.x*30,p.y*30,p.z*30)-.5)
    return [p,rgb(tint),blend(0,N,v),u,v,5]
  },true)
  // Rows of dermal papillae and alternating ventral podia.
  for(let j=0;j<7;j++)for(let i=0;i<18;i++){
    const v=.051+.051*i+(j%2?.022:0),angle=(.068+.147*j)*pi+.057*sin(i*19)
    const p=position(v,angle),q=p.clone().add(new V(-.016,.043*sin(angle),.035*cos(angle)))
    const b=Math.round(v*(N-1))
    g.segment(b,p,q,.018,.005,'#ae7757',5,8,10,-.071)
    g.oval(b,q,[.0065,.007,.0065],'#e1ad76',3,8,5)
  }
  for(let i=0;i<36;i++)for(let s of [-1,1]){
    const v=.07+i*.024,p=position(v,pi*1.5+s*.54)
    g.segment(Math.round(v*(N-1)),p,p.clone().add(new V(.016,-.032,s*.012)),.006,.003,'#946043',3,4,8)
  }
  const arms=[]
  for(let j=0;j<12;j++){
    const f=j*tau/12,p=position(.993,f)
    const b=rig.joint('摄食触手',p,N-1);arms.push(b)
    g.segment(b,p,p.clone().add(new V(.061,.049*sin(f),.052*cos(f))),.011,.004,'#dca86e',3)
  }
  rig.attach(g,crust,'疣足、体壁和触手')
  rig.root.scale.setScalar(size)
  let time=0,touched=-10
  function move(t){
    time=t
    const tuck=clamp((t-touched)*3.5)*Math.exp(-1.07*(t-touched))
    const pos=rig.root.position
    pos.set(x+.127*sin(t*.237+phase),0,z)
    pos.y=ground(pos.x,pos.z)+size*.102
    // Drive the centerline over the terrain, with a posterior-to-anterior contraction wave.
    for(let i=0;i<N;i++){
      const v=i/(N-1),b=rig.bones[i],rest=rig.bind[i],prev=rig.bind[i-1]
      const dx=rest.x*(1-.41*tuck)+.017*sin(3.1*t-i*.68)
      const dz=rest.z+.029*cos(1.2*t-4*v)+tuck*.19*sin(pi*v)
      const y=(ground(pos.x+size*dx,pos.z+size*dz)-pos.y)/size+.78*radius(v)+.011
      b.position.set(dx,y,dz)
      if(i)b.position.sub(last)
      last.set(dx,y,dz)
    }
    arms.forEach((b,j)=>rig.bones[b].rotation.z=.39*sin(t*3+j*.31))
  }
  const last=new V()
  move(0)
  return {rig,root:rig.root,move,startle(){touched=time}}
}
