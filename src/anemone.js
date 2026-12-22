import {T,V,Shape,mesh,shader,rand,clamp,pi,tau,sin,cos,pow,max,rgb,sqrt} from './core.js'
import {collide} from './contact.js'
// Percentages shared with the settings panel.
export const anemoneDefaults=Object.freeze({softness:70,sway:45})
const steps=11,sides=9, ringsCount=steps+4
const tissue=shader(`
  float v=U.y;
  float pearl=pow(smoothstep(.71,.97,v),2.);
  float striation=sin(U.x*69.+4.*v)*.022;
  float fres=1.-abs(dot(n,normalize(cameraPosition-P)));
  vec3 detail=swatch(vec2(v*1.14,U.x*.71),vec2(1.,0.));
  c*=.81+striation+.11*noise3(P*55.)+.08*noise3(P*18.)+.13*detail;
  c*=1.-.19*smoothstep(.64,.87,noise3(P*71.));
  c=mix(c,c*vec3(1.11,1.04,.97),smoothstep(.75,.95,v));
  float shadow=mix(.63,1.,lightMask(P));
  vec3 light=tissueLight(c,n,.19,.037+.101*v,shadow,diameter,1.08);
  light+=c*(.061*pearl+.051*fres)*(1.-night);
  gl_FragColor=vec4(light,1.);
`)
tissue.vertexShader='attribute float thickness;varying float diameter; '+tissue.vertexShader.replace('L=position;', 'diameter=thickness;L=position;')
tissue.fragmentShader='varying float diameter; '+tissue.fragmentShader
export function anemone(parent,water,x,y,z,r,h,count,base,mid,tip){
  const paths=[],s=new Shape(),a=rgb(base),b=rgb(mid),c=rgb(tip)
  const foot=new Shape()
  // A rounded mantle under the outer row of roots keeps the tentacle
  // bases joined to the animal even where it overhangs its mounting rock.
  const profile=new T.CatmullRomCurve3([
    [.36,-.57],[.63,-.44],[.77,-.34],[.829,-.235],[.822,-.161],
    [.755,-.109],[.65,-.095],[.41,-.047],[.12,-.032],[0,-.069]
  ].map(([rad,y])=>new V(rad,y,0)))
  const section=profile.getPoints(45)
  foot.patch(160,45,(u,v,i,j)=>{
    const angle=tau*u,{x:radius,y:height}=section[j]
    const fold=sin(14*angle+.83*v)+.55*cos(26*angle)+.69*sin(5*angle+.64)
    const m=1+.022*fold+.012*sin(47*angle+v*1.8)
    const flange=.034*sin(9*angle)*radius**3+.018*cos(5*angle+v*1.6)*radius
    const p=new V(cos(angle)*r*.98*m*radius,(height+flange)*h,sin(angle)*r*.78*m*radius)
    const col=a.clone().lerp(b,.31*radius+.097*sin(angle*61+v*.9))
    col.multiplyScalar(v>.94?.31:.58+.078*cos(31*angle)+.04*fold)
    return [p,col]
  },true)
  const baseMesh=mesh(parent,foot.geo(),tissue,'海葵口盘与基柱',x,y,z)
  baseMesh.geometry.setAttribute('thickness',new T.BufferAttribute(new Float32Array(foot.p.length/3).fill(.135*r),1))
  baseMesh.layers.enable(1)
  for(let i=0;i<count;i++){
    const angle=i*2.39996,rad=sqrt(.008+.992*(i+.3)/count)
    const p=new V(cos(angle)*rad*r*.77,-rad*rad*h*.19-.075,sin(angle)*rad*r*.59)
    let size=h*rand(.64,1.16)*(1-.24*rad**2)
    let width=r*rand(.014,.032)
    const dir=new V(cos(angle)*rad*.97+rand(-.16,.16),1,sin(angle)*rad*.78+rand(-.15,.15)).normalize()
    const curl=new V(cos(angle*2.35),.12,sin(angle*2.35)).multiplyScalar(rand(.2,.52))
    let path=[],len=size/steps
    for(let j=0;j<=steps;j++){
      const tangent=dir.clone().addScaledVector(curl,(.65+.46*j/steps)*sin(j*.45+angle)).normalize()
      const q=j?path[j-1].p.clone().addScaledVector(tangent,len):p.clone()
      path.push({p:q,rest:q.clone(),tangent,bend:new V(),rate:new V(),load:new V(),contact:new V(),
        radius:width*(j===steps?1.32+.25*sin(angle*3.1):j===steps-1?1.09+.24*sin(angle*3.1):1-.42*j/steps)})
    }
    const tint=b.clone().multiplyScalar(rand(.71,1.13))
    s.patch(sides,ringsCount,(u,v,k,j)=>{
      j=Math.min(j,steps)
      const col=a.clone().lerp(tint,pow(v,.76)).lerp(c,v**7)
      return [path[j].p.clone().add(new V(cos(u*tau),0,sin(u*tau)).multiplyScalar(path[j].radius)),col]
    },true)
    const stiffness=clamp(.65+.37*width/(r*.023)+.24*(.86-size/h),.78,1.24)
    paths.push({path,dir,len,stiffness})
  }
  const geo=s.geo(),obj=mesh(parent,geo,tissue,'奶嘴海葵',x,y,z)
  const thickness=new Float32Array(geo.attributes.position.count)
  let n=0
  for(const {path} of paths)for(let j=0;j<=ringsCount;j++){
    const diameter=path[Math.min(steps,j)].radius*2*(j<=steps?1:cos((j-steps)*pi*.125))
    for(let i=0;i<=sides;i++)thickness[n++]=diameter
  }
  geo.setAttribute('thickness',new T.BufferAttribute(thickness,1))
  geo.computeBoundingSphere();geo.boundingSphere.radius+=h*1.12
  const pos=geo.attributes.position,norm=geo.attributes.normal
  pos.setUsage(T.DynamicDrawUsage);norm.setUsage(T.DynamicDrawUsage)
  const q=new V(),vel=new V(),force=new V(),ax=new V(),l=new V(),b2=new V()
  const ringCos=[],ringSin=[],capCos=[],capSin=[]
  for(let i=0;i<=sides;i++){ringCos.push(cos(i*tau/sides));ringSin.push(sin(i*tau/sides))}
  for(let j=0;j<=ringsCount;j++){const a=max(0,j-steps)*pi*.125;capCos.push(cos(a));capSin.push(sin(a))}
  const brush={p:new V(),v:new V(),life:0,radius:.4}
  function push(p,velocity,strength=1){
    brush.p.copy(p);brush.v.copy(velocity).clampLength(0,2.4)
    brush.life=.24*strength;brush.radius=.34+.095*strength
  }
  // Each segment bends from its own unloaded tangent. Store angular
  // deflection and its rate separately from contact and skin positions.
  const motion={...anemoneDefaults}
  let softness=motion.softness*.01,sway=motion.sway*.01
  const brushDelta=new V(),distal=new V(),lastAxis=new V()
  const cosLimit=cos(.285),sinLimit=sin(.285)
  function step(dt,list=[],barrier=null){
    // Ease live edits. Never rescale stored bends or reset the chain.
    const blend=1-Math.exp(-dt*10)
    softness+=(clamp(motion.softness*.01)-softness)*blend
    sway+=(clamp(motion.sway*.01)-sway)*blend
    const flex=softness-.25,drive=sway*2.5
    const near=list.filter(a=>a.fish.position.distanceTo(obj.position)<a.size*.61+r+h)
    brush.life=max(0,brush.life-dt)
    let hits=0
    for(const {path,len,stiffness} of paths){
      // Sample all forces in the same pose before moving any joints.
      for(let j=1;j<=steps;j++){
        const {p,load,contact,radius}=path[j]
        q.addVectors(p,obj.position)
        water.sample(q,vel,1)
        load.copy(vel).multiplyScalar(.39*drive).clampLength(0,.16*drive)
        contact.set(0,0,0)
        if(near.length&&collide(q,radius,near,contact))hits++
        if(brush.life>0){
          brushDelta.subVectors(q,brush.p)
          const w=clamp(1-brushDelta.lengthSq()/brush.radius**2)*brush.life
          load.addScaledVector(brushDelta.normalize(),w*.85)
          load.addScaledVector(brush.v,w*.37)
        }
      }
      if(barrier)barrier(path,obj.position,dt)
      // Distal loads act on the sections below them. The base is stiffer;
      // the tips trail behind. Limit total bending even under opposing hits.
      distal.set(0,0,0)
      for(let j=steps;j>0;j--){
        const {load,contact}=path[j]
        load.addScaledVector(contact,5.3/h).clampLength(0,.37)
        if(j<steps)load.lerp(distal,.48)
        distal.copy(load)
      }
      for(let j=1;j<=steps;j++){
        const {p,load,rate,bend,tangent}=path[j],u=j/steps
        // Softer tips bend further and lag the base. The water slider
        // changes only current loading, leaving touch and fish contacts live.
        const k=stiffness*(61-35.5*u)*(1-.9*flex*u)/(1+.65*flex)
        const drag=(1.77-.58*flex)*sqrt(k)
        // Implicit spring-damper, integrated in seconds at both 30 and 60 Hz.
        force.copy(load).multiplyScalar((.15+.91*u*(.5+.5*u))*(1+flex*(1.60*u-.35)))
        force.addScaledVector(tangent,-force.dot(tangent)).sub(bend)
        rate.addScaledVector(force,k*dt).multiplyScalar(1/(1+dt*(drag+dt*k)))
        rate.clampLength(0,.24+.43*u)
        bend.addScaledVector(rate,dt).clampLength(0,.36+.14*max(0,flex))
        q.addVectors(tangent,bend).normalize()
        if(j>1&&q.dot(lastAxis)<cosLimit){
          q.addScaledVector(lastAxis,-q.dot(lastAxis)).setLength(sinLimit).addScaledVector(lastAxis,cosLimit)
        }
        p.copy(path[j-1].p).addScaledVector(q,len)
        lastAxis.copy(q)
      }
    }
    return hits
  }
  // Parallel transport one frame per ring, then expand the section directly
  // into the two streaming buffers. The same surface is used by the shadow pass.
  function draw(){
    const xyz=pos.array,nn=norm.array
    let i=0
    for(const {path,len} of paths){
      l.set(1,0,0)
      for(let j=0;j<=ringsCount;j++){
        const point=path[Math.min(steps,j)],p=point.p,radius=point.radius
        const hi=path[Math.min(steps,j+1)],lo=path[Math.min(steps-1,max(0,j-1))]
        ax.subVectors(hi.p,lo.p).normalize()
        if(Math.abs(l.dot(ax))>.9998)l.set(0,0,1)
        b2.crossVectors(l,ax).normalize();l.crossVectors(ax,b2).normalize()
        const height=radius*1.13*capSin[j],w=radius*capCos[j]
        const x=p.x+ax.x*height,y=p.y+ax.y*height,z=p.z+ax.z*height
        const slope=(lo.radius-hi.radius)/((j?2:1)*len)
        const section=j<steps?1/sqrt(1+slope*slope):capCos[j]
        const tip=j<steps?slope*section:capSin[j]
        for(let k=0;k<=sides;k++){
          const a=ringCos[k],b=ringSin[k]
          const nx=l.x*a+b2.x*b,ny=l.y*a+b2.y*b,nz=l.z*a+b2.z*b
          xyz[i]=x+w*nx;xyz[i+1]=y+w*ny;xyz[i+2]=z+w*nz
          nn[i]=-nx*section-ax.x*tip;nn[i+1]=-ny*section-ax.y*tip;nn[i+2]=-nz*section-ax.z*tip
          i+=3
        }
      }
    }
    pos.needsUpdate=norm.needsUpdate=true
  }
  return {obj,baseMesh,paths,step,draw,push,brush,motion,r,h}
}
