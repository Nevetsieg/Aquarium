import {T,V,clamp,sin,cos,tau,mix,exp,max,min,pi} from './core.js'
import {sandHeight} from './anatomy.js'

// Sample a local strip from the actual displaced front of the reef. Each
// cross-section turns onto the substrate and up the inner face of the glass.
function surfaceStrip(scene,x0,ground){
  const W=57,H=41,dx=.04,dy=.0325,left=x0-(W-1)*dx*.5
  const cells=new Float32Array(W*H),tmp=new V()
  scene.updateMatrixWorld(true)
  scene.traverse(o=>{
    if(!o.userData.rock||o.position.z<-.4||Math.abs(o.position.x-x0)>2.94)return
    const a=o.geometry.attributes.position
    for(let i=0;i<a.count;i++){
      tmp.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld)
      const u=Math.round((tmp.x-left)/dx),v=Math.round(tmp.y/dy)
      if(u<0||u>=W||v<0||v>=H)continue
      const k=u+v*W
      cells[k]=max(cells[k],tmp.z)
    }
  })
  function front(i,y){
    let z=0,m=0
    const v=clamp(Math.round(y/dy),0,H-1)
    for(let b=max(0,v-2);b<=min(v+2,H-1);b++)for(let a=max(0,i-2);a<=min(W-1,i+2);a++){
      const n=cells[a+b*W]
      if(n>.48){const w=1/(1+(a-i)**2+(b-v)**2);z+=w*n;m+=w}
    }
    return m?z/m:1.41
  }
  const lines=Array.from({length:W},(_,i)=>{
    const x=left+i*dx,z0=clamp(front(i,.32)+.097,1.37,2.13)
    const bed=ground(x,z0)
    const points=[]
    for(let j=12;j>=1;j--){
      const y=bed+.15+j*.061
      const z=clamp(front(i,y)+.056,z0-.57,z0+.1)
      points.push(new V(x,y,z))
    }
    points.push(new V(x,bed+.125,z0+.016))
    for(let j=0;j<=10;j++){
      const z=mix(z0+.117,2.807,j/10)
      points.push(new V(x,ground(x,z)+.014,z))
    }
    points.push(new V(x,ground(x,2.89)+.055,2.915),new V(x,ground(x,2.967)+.152,2.978))
    const path=new T.CatmullRomCurve3(points)
    const line=path.getSpacedPoints(108),base=line.at(-1)
    const length=path.getLength()
    return {line,base,length}
  })
  const a=new V(),b=new V()
  function column(i,s,out){
    const {line,base,length}=lines[i]
    if(s>=0)return out.copy(base).addScaledVector(up,s)
    const k=clamp(1+s/length)*108,j=min(107,Math.floor(k))
    return out.lerpVectors(line[j],line[j+1],k-j)
  }
  return (x,s,out)=>{
    const u=clamp((x-left)/dx,0,W-1),i=min(W-2,Math.floor(u))
    column(i,s,a);column(i+1,s,b)
    return out.lerpVectors(a,b,u-i)
  }
}
const up=new V(0,1,0),right=new V(1,0,0),gravity=new V(0,-1,0)
export function walker(scene,rig,x,size,angle){
  const o=rig.root,ground=sandHeight(scene),surface=surfaceStrip(scene,x,ground)
  const left=x<0
  const tangent=new V(),axis=new V(),n=new V(),t0=new V(),t1=new V(),normal=new V()
  const ref=new V(),prev=new V(),goal=new V(),aim=new V(),lift=new V()
  const q=new T.Quaternion(),last=new T.Quaternion(),inv=new T.Quaternion(),basis=new T.Matrix4()
  const arms=Array.from({length:5},(_,i)=>({soft:0,hit:-10,rest:new V(cos(i*tau/5),0,sin(i*tau/5)),drag:new V()}))
  let time=0,s=left?-1.42:-.25,sign=1,rest=0,pressure=0,falling=false,fallAge=0,baseX=x
  const launch=new T.Quaternion(),velocity=new V(),turn=new T.Quaternion(),settle=new T.Quaternion()
  const state={rig,root:o,arms,move,startle,falling:false,s,arm:-1,pressure:0,drops:0}
  function startle(index=0){
    index=clamp(index|0,0,4)
    state.arm=index
    arms[index].hit=time
    arms[index].soft=1
    pressure+=1
    if(pressure>=2.3&&!falling){
      falling=true;state.drops++;fallAge=0;pressure=0
      launch.copy(o.quaternion)
      velocity.set(left?.082:-.075,.067,s>-.2?-.46:.36)
      settle.setFromAxisAngle(up,angle+(left?.83:-.69))
      for(const arm of arms)arm.hit=time-.12
    }
    state.pressure=pressure;state.falling=falling
  }
  function frameAt(xx,ss,pos,nn){
    surface(xx,ss,pos)
    surface(xx,ss+.044,t0);surface(xx,ss-.044,t1)
    tangent.subVectors(t0,t1).normalize()
    if(tangent.lengthSq()<.5)tangent.set(0,-1,0)
    nn.crossVectors(tangent,right).normalize()
    return pos
  }
  function move(t){
    const dt=clamp(t-time,0,.09);time=t
    pressure=max(0,pressure-dt*.24)
    if(falling){
      fallAge+=dt
      velocity.y-=dt*1.95
      velocity.multiplyScalar(exp(-dt*1.12))
      o.position.addScaledVector(velocity,dt)
      const u=clamp(fallAge/.95)
      o.quaternion.slerpQuaternions(launch,settle,u*u*(3-2*u))
      o.rotateZ(.19*sin(4*fallAge)*sin(pi*u))
      const bed=ground(o.position.x,o.position.z)+.094*size
      if(o.position.y<=bed){
        o.position.y=bed
        velocity.y=0
        if(u>=1){
          falling=false;rest=1.6;baseX=o.position.x
          // Find the closest place on the bed and blend the grip back in.
          let d=Infinity
          for(let k=-150;k<=0;k++){
            const ds=surface(baseX,k/100,t0).distanceToSquared(o.position)
            if(ds<d){s=k/100;d=ds}
          }
          sign=1
        }
      }
    }else{
      const gait=.054+.011*cos(2.4*t+angle)+.008*sin(.65*t)
      rest=max(0,rest-dt)
      if(!rest)s+=dt*sign*gait*(1-.18*min(pressure,2))
      if(s>2.21||s< -1.53)sign=s>0?-1:1
      baseX+=(x+.17*sin(.232*t+angle)-baseX)*(1-exp(-dt*.53))
      frameAt(baseX,s,ref,n).addScaledVector(n,.084*size)
      axis.crossVectors(n,tangent).normalize()
      q.setFromRotationMatrix(basis.makeBasis(axis,n,tangent))
      q.multiply(turn.setFromAxisAngle(up,angle+.18*sin(t*.126)))
      const w=t===0?1:1-exp(-dt*(rest?2.8:15))
      o.position.lerp(ref,w)
      o.quaternion.slerp(q,w)
    }
    inv.copy(o.quaternion).invert()
    const yaw=angle+.18*sin(t*.126)
    for(let i=0;i<5;i++){
      const arm=arms[i],a=i*tau/5-yaw,phase=t*2.35+1.86*i
      const limp=max(falling?.82:0,clamp(1-(t-arm.hit-.54)/2.83))
      arm.soft+=(limp-arm.soft)*(1-exp(-dt*5.7))
      const soft=arm.soft
      // Limp arms lose suction and sag under their own weight. The intact
      // arms keep their tip contacts on the sampled surface around a corner.
      arm.drag.lerp(lift.copy(gravity).multiplyScalar(soft*.62).addScaledVector(right,soft*.21*sin(phase*.47)),1-exp(-dt*6))
      prev.copy(o.position);last.identity()
      for(let j=0;j<6;j++){
        const w=(j+1)/6,r=(j+1)*size/5
        const reach=a+.091*sin(phase-3.1*w)*w
        if(falling){
          goal.copy(arm.rest).applyQuaternion(o.quaternion).multiplyScalar(r).add(o.position)
          goal.z=min(2.964,goal.z)
        }else{
          frameAt(baseX+cos(reach)*r,s+sin(reach)*r,goal,normal)
          goal.addScaledVector(normal,size*(.085*(1-w)+.018+.046*w*max(0,sin(phase-w*2.56))+.16*soft*w))
          if(rest)goal.lerp(lift.copy(arm.rest).applyQuaternion(o.quaternion).multiplyScalar(r).add(o.position),clamp(rest/1.6))
        }
        goal.addScaledVector(arm.drag,r*w)
        goal.y=max(ground(goal.x,goal.z)+size*.022,goal.y)
        aim.subVectors(goal,prev).normalize()
        if(aim.lengthSq()<.7)aim.copy(arm.rest).applyQuaternion(o.quaternion)
        prev.addScaledVector(aim,size*.2)
        aim.applyQuaternion(inv)
        q.setFromUnitVectors(arm.rest,aim)
        const bone=rig.bones[1+i*6+j]
        bone.quaternion.copy(last).invert().multiply(q)
        last.copy(q)
      }
    }
    state.s=s;state.pressure=pressure;state.falling=falling
  }
  move(0)
  return state
}
