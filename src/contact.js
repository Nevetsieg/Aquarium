import {V,T,clamp,sqrt,max,min,exp} from './core.js'
import {buildClearance} from './clearance.js'
const test=new V(),offset=new V(),normal=new V(),point=new V(),locus=new V()
// Six overlapping ellipsoids model shoulder, belly, snout and receding caudal peduncle.
// They follow the bony centerline and support local contacts without mesh triangle queries.
export function updateColliders(list){
  for(const a of list){
    if(!a.parts){
      a.parts=Array.from({length:6},()=>({p:new V(),size:new V()}))
      a.rotationInv=new T.Quaternion()
      a.push=new V();a.hits=0
    }
    const rot=a.fish.quaternion
    a.rotationInv.copy(rot).invert();a.push.set(0,0,0);a.hits=0
    for(let i=0;i<6;i++){
      const part=a.parts[i],j=[0,0,3,6,9,12][i],w=[.42,.81,1,.91,.65,.3][i]
      const x=i<2?.403-i*.131:a.spine[j].y
      part.p.set(x,0,a.spine[j].z).multiplyScalar(a.size).applyQuaternion(rot).add(a.fish.position)
      part.size.set(i===0?.092:.113,a.halfHeight*w,a.halfWidth*w).multiplyScalar(a.size)
    }
  }
}
export function collide(pos,r,near,out){
  out.set(0,0,0)
  let hit=null,best=0
  for(const fish of near){
    if(fish.fish.position.distanceToSquared(pos)>(fish.size*.68+r)**2)continue
    for(const part of fish.parts){
      offset.subVectors(pos,part.p).applyQuaternion(fish.rotationInv)
      const x=part.size.x+r,y=part.size.y+r,z=part.size.z+r
      test.set(offset.x/x,offset.y/y,offset.z/z)
      const d2=test.lengthSq()
      if(d2>=1)continue
      normal.set(test.x/x,test.y/y,test.z/z)
      if(d2<1e-8)normal.set(0,1,0)
      const depth=min(.19,(1-sqrt(d2))*sqrt(max(d2,1e-8))/max(.0001,normal.length()))
      if(depth>best){
        hit=fish;best=depth
        out.copy(normal).normalize().applyQuaternion(fish.fish.quaternion).multiplyScalar(depth)
      }
    }
  }
  if(hit){
    hit.hits++
    hit.push.sub(out)
  }
  return !!hit
}
export function respond(list,dt){
  for(const a of list)if(a.hits){
    const n=a.push.multiplyScalar((a.k===2?.29:1)/a.hits)
    a.contact.addScaledVector(n,1.98).clampLength(0,1.17)
    a.fish.position.addScaledVector(n,.22)
    const s=a.vel.dot(n)
    if(s<0)a.vel.addScaledVector(n,-.56*s/max(.0001,n.lengthSq()))
    a.burst=max(a.burst,.48)
  }
}
const stiffness={'海扇':23,'鹿角珊瑚':119,'层状蔷薇珊瑚':173,'脑珊瑚':206,'纽扣珊瑚':48,'管海绵':67}
const toHalf=T.DataUtils.toHalfFloat
// Reduced elastic lattice. Occupied cells are found from the actual mesh and take contact.
// Empty neighbours interpolate the motion, avoiding seams between skin patches.
class Colony {
  constructor(obj){
    const g=obj.geometry;g.computeBoundingBox()
    const bbox=g.boundingBox,extent=bbox.getSize(new V()),start=bbox.min.clone()
    this.obj=obj;this.K=stiffness[obj.name];this.box=bbox.clone().translate(obj.position)
    const W=clamp(Math.ceil(extent.x*3.1),4,13),H=clamp(Math.ceil(extent.y*3.8),4,14),D=clamp(Math.ceil(extent.z*3.2),3,8)
    const size=W*H*D,nodes=this.nodes=[],stride=W*H
    const arr=this.array=new Uint16Array(size*4)
    const tex=this.tex=new T.Data3DTexture(arr,W,H,D)
    tex.format=T.RGBAFormat;tex.type=T.HalfFloatType;tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true
    const inv=new V(W-1,H-1,D-1).divide(extent)
    for(let z=0;z<D;z++)for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const n=nodes.length,rest=new V(x,y,z).divide(inv).add(start).add(obj.position)
      const adj=[]
      if(x)adj.push(n-1);if(x<W-1)adj.push(n+1)
      if(y)adj.push(n-W);if(y<H-1)adj.push(n+W)
      if(z)adj.push(n-stride);if(z<D-1)adj.push(n+stride)
      const flexible=(y/(H-1))**1.25
      nodes.push({adj,rest,p:new V(),v:new V(),flexible,occupied:0,center:new V(),signal:0,alarm:0})
    }
    const attr=g.attributes.position
    for(let i=0;i<attr.count;i+=4){
      test.fromBufferAttribute(attr,i).sub(start).multiply(inv)
      const n=Math.round(test.x)+W*Math.round(test.y)+stride*Math.round(test.z)
      const cell=nodes[n]
      cell.center.add(point.fromBufferAttribute(attr,i));cell.occupied++
    }
    for(const cell of nodes)if(cell.occupied)cell.center.multiplyScalar(1/cell.occupied).add(obj.position)
    this.radius=min(.154,.44/Math.max(inv.x,inv.y,inv.z)+.043)
    const source=obj.material,mat=new T.ShaderMaterial({side:source.side,fragmentShader:source.fragmentShader})
    mat.uniforms={...source.uniforms,cage:{value:tex},cageMin:{value:start},cageInv:{value:inv},cageDim:{value:new V(W,H,D)}}
    mat.vertexShader='uniform highp sampler3D cage; uniform vec3 cageMin,cageInv,cageDim; '+source.vertexShader.replace('P=(modelMatrix',`
      vec3 st=((p-cageMin)*cageInv+.5)/cageDim;
      vec3 movement=texture(cage,st).xyz;
      p+=movement;
      n.y-=dot(n.xz,movement.xz)*.27;
      P=(modelMatrix`)
    obj.material=mat
    this.contacts=0
  }
  // Light contact closes the local polyps without turning off their neighbours.
  // Alarm in the fourth lattice channel recovers much more slowly than it rises.
  stimulate(pos,r=.34){
    if(!this.obj.geometry.calices||this.box.distanceToPoint(pos)>r)return 0
    let affected=0
    for(const n of this.nodes){
      const d=locus.addVectors(n.occupied?n.center:n.rest,n.p).distanceTo(pos)
      if(d<1.78*r){
        n.signal=max(n.signal,clamp(2.6-1.49*d/r))
        if(n.occupied)affected++
      }
    }
    return affected
  }
  step(dt,water,list,deferPack=false){
    const near=list.filter(a=>this.box.distanceToPoint(a.fish.position)<a.size*.61+.48)
    const nodes=this.nodes,k=this.K
    const vWater=new V(),strain=new V(),impact=new V()
    let hits=0
    const forget=exp(-dt*1.04),relax=1-exp(-dt*1.28),close=1-exp(-dt*3.08)
    for(const node of nodes){
      const {p,v,flexible:f,adj,occupied}=node
      if(!f)continue
      water.sample(point.addVectors(node.rest,p),vWater)
      strain.copy(p).multiplyScalar(-adj.length)
      for(const i of adj)strain.add(nodes[i].p)
      v.addScaledVector(strain,dt*29).addScaledVector(p,-dt*k)
      v.addScaledVector(vWater,dt*f*(k<60?9.8:5.7))
      v.multiplyScalar(exp(-dt*(5+.41*sqrt(k))))
      if(occupied&&near.length&&collide(point.addVectors(node.center,p),this.radius,near,impact)){
        this.stimulate(point,.27)
        const factor=k<60?.83:.44
        v.addScaledVector(impact,19*f*factor);p.addScaledVector(impact,.34*f*factor);hits++
      }
    }
    for(let i=0;i<nodes.length;i++){
      const node=nodes[i],{p,v,flexible}=node
      if(node.signal>0||node.alarm>0){
        const reflex=clamp(node.signal*2.9)
        node.alarm+=(reflex-node.alarm)*(reflex>node.alarm?close:relax)
        node.signal*=forget
        if(node.alarm<.0004&&node.signal<.0001)node.alarm=node.signal=0
        this.array[i*4+3]=toHalf(node.alarm)
      }
      if(!flexible)continue
      v.clampLength(0,1.7)
      p.addScaledVector(v,dt).clampLength(0,(k<60?.37:.118)*flexible)
      if(!deferPack){
        this.array[i*4]=toHalf(p.x);this.array[i*4+1]=toHalf(p.y);this.array[i*4+2]=toHalf(p.z)
      }
    }
    this.tex.needsUpdate=true
    this.contacts+=hits
    return hits
  }
}
export function softReef(scene,water,list,garden){
  const colonies=[]
  scene.traverse(o=>{if(o.isMesh&&stiffness[o.name])colonies.push(new Colony(o))})
  const clearance=buildClearance(scene,colonies,garden)
  const stats={coral:0,anemone:0,clearance:clearance.stats}
  function step(dt){
    updateColliders(list)
    for(const col of colonies)stats.coral+=col.step(dt,water,list,true)
    clearance.solve(water.precision)
    for(const a of garden)stats.anemone+=a.step(dt,list,clearance.barrier)
    respond(list,dt)
  }
  function touch(p){let count=0;for(const col of colonies)count+=col.stimulate(p);return count}
  return {colonies,stats,step,touch,clearance}
}
