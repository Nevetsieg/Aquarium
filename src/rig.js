import {T,V,Shape,group,clamp} from './core.js'

// Bind-space joint centers are supplied in local animal coordinates. All meshes of an
// animal share the skeleton, including the translucent membranes and moving jaw.
export class Rig {
  constructor(parent,name){
    this.root=group(parent,name)
    this.bones=[];this.bind=[]
  }
  joint(name,position,parent=-1){
    const b=new T.Bone()
    b.name=name;b.position.copy(position)
    if(parent>=0)b.position.sub(this.bind[parent])
    ;(this.bones[parent]||this.root).add(b)
    this.bind.push(position.clone())
    this.bones.push(b)
    return this.bones.length-1
  }
  finish(){
    this.root.updateWorldMatrix(true,true)
    this.skeleton=new T.Skeleton(this.bones)
  }
  attach(shape,material,name){
    if(!this.skeleton)this.finish()
    const o=new T.SkinnedMesh(shape.geo(),material)
    o.name=name
    this.root.add(o)
    o.updateWorldMatrix(true,false)
    o.bind(this.skeleton,o.matrixWorld.clone())
    o.geometry.computeBoundingSphere()
    o.boundingSphere=o.geometry.boundingSphere.clone()
    o.boundingSphere.radius=o.boundingSphere.radius*1.35+.19
    o.frustumCulled=true
    o.layers.enable(1)
    return o
  }
}
export class Skin extends Shape {
  indices=[];weights=[];extra=[];patches=[]
  surface(w,h,fun,wrap=false,flip=false){
    this.patches.push({start:this.p.length/3,w,h,flip})
    this.patch(w,h,(u,v,i,j)=>{
      const [p,c,joint,x=u,y=v,a=0,b=0,d=0]=fun(u,v,i,j)
      let [first,next,f]=typeof joint==='number'?[joint,0,0]:joint
      f=clamp(f)
      this.indices.push(first,next,0,0)
      this.weights.push(1-f,f,0,0)
      this.extra.push(a,b,d)
      return [p,c,x,y]
    },wrap,flip)
  }
  // Alternate index buffers sample the same skin, including both seams and
  // all patch borders. Bone transforms, UVs and vertex normals remain identical.
  distances(mesh){
    const high=mesh.geometry
    function reduced(patches,skip){
      const ids=[]
      for(const {start,w,h,flip} of patches){
        const dx=Math.min(skip,Math.max(1,w>>3))
        const dy=Math.min(skip,Math.max(1,h>>2))
        for(let j=0;j<h;j+=dy)for(let i=0;i<w;i+=dx){
          const a=start+i+j*(w+1),b=a+Math.min(dx,w-i)
          const d=a+Math.min(dy,h-j)*(w+1),n=d+(b-a)
          if(flip)ids.push(a,d,b,d,n,b);else ids.push(a,b,d,d,b,n)
        }
      }
      const g=new T.BufferGeometry()
      for(const [key,attr] of Object.entries(high.attributes))g.setAttribute(key,attr)
      g.setIndex(ids)
      g.boundingSphere=high.boundingSphere
      return g
    }
    const mid=reduced(this.patches,2),far=reduced(this.patches,3)
    let level=0
    return px=>{
      const next=px>(level===0?166:192)?0:px>(level<2?72:85)?1:2
      if(next!==level){
        level=next
        mesh.geometry=level===0?high:level===1?mid:far
      }
    }
  }
  geo(){
    const g=super.geo()
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.indices,4))
    g.setAttribute('skinWeight',new T.Float32BufferAttribute(this.weights,4))
    g.setAttribute('detail',new T.Float32BufferAttribute(this.extra,3))
    return g
  }
}
export function blend(start,count,t){
  const u=clamp(t)*(count-1),i=Math.min(count-2,Math.floor(u))
  return [start+i,start+i+1,u-i]
}
