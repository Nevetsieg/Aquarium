import {T,V,clamp} from './core.js'
const test=new V(),probe=new V(),target=new V()

// The depth read chooses the visible surface. Narrow the ray to a small
// interval there before testing skin triangles. This prevents a click on a
// foreground fin or coral from passing through to a hidden animal.
export function subjects(fish,critters,slugs,moray,residents,soft,garden,jellies=[]){
  const bottom=[...critters,...slugs,moray,...residents.animals,...jellies]
  function identify(ray,hit){
    if(!hit)return null
    const dist=ray.ray.origin.distanceTo(hit)
    ray.near=Math.max(0,dist-.058);ray.far=dist+.058
    let best=.06,pick=null
    for(const a of bottom){
      const rig=a.rig
      for(const obj of rig.root.children){
        if(!obj.isSkinnedMesh||!obj.visible)continue
        const sphere=obj.boundingSphere
        probe.copy(sphere.center).applyMatrix4(obj.matrixWorld)
        if(probe.distanceTo(hit)>sphere.radius*obj.matrixWorld.getMaxScaleOnAxis())continue
        const intersections=ray.intersectObject(obj,false)
        for(const contact of intersections){
          const d=Math.abs(contact.distance-dist)
          if(d>=best)continue
          best=d
          if(a.cords){
            pick={...a.subject,a,kind:'jelly',rig,hit}
            continue
          }
          let arm=-1
          if(a.arms){
            const idx=contact.face.a,attr=obj.geometry.attributes
            const bone=attr.skinWeight.getY(idx)>.5?attr.skinIndex.getY(idx):attr.skinIndex.getX(idx)
            arm=clamp(Math.floor((bone-1)/6),0,4)
          }
          pick={a,rig,arm,hit,kind:a.arms?'star':'bottom',fish:a.head?{position:a.head,name:'海鳝'}:a.root,
            magnification:a.head?5.83:a.shrimp?17.2:a.arms?5.71:7.25,vel:a.velocity}
        }
      }
    }
    if(pick)return pick
    // Fin cloth is deformed in the shader. Test the measured point in the
    // local frame and against the actual, bending centreline of each fish.
    for(const a of fish.list){
      const pos=a.fish.position
      if(pos.distanceToSquared(hit)>(a.size*.81+.02)**2)continue
      test.copy(hit).sub(pos).applyQuaternion(new T.Quaternion().copy(a.fish.quaternion).invert()).divideScalar(a.size)
      if(Math.abs(test.y)>a.halfHeight*1.52+.046||test.x>.557||test.x<-.62)continue
      const center=a.spine.reduce((p,b)=>Math.abs(test.x-b.y)<Math.abs(test.x-p.y)?b:p,a.spine[0])
      const error=Math.abs(test.z-(test.x>a.anchor?0:center.z))
      if(error>a.halfWidth+.173)continue
      const d=error*a.size+.12*hit.distanceTo(pos)
      if(!pick||d<best){best=d;pick={a,kind:'fish',fish:a.fish,vel:a.vel,rig:a.rig,size:a.size,hit}}
    }
    if(pick)return pick
    best=.132
    for(const a of garden){
      const o=a.obj.position
      if(o.distanceToSquared(hit)>(a.r+a.h+.25)**2)continue
      test.subVectors(hit,o)
      for(const {path} of a.paths)for(const node of path){
        const d=test.distanceTo(node.p)
        if(d>best)continue
        best=d
        pick={a,kind:'anemone',fish:{name:'海葵',position:hit},magnification:6.5,hit}
      }
    }
    if(pick)return pick
    best=.36
    for(const c of soft.colonies){
      if(c.box.distanceToPoint(hit)>.29)continue
      for(const node of c.nodes)if(node.occupied){
        const d=probe.addVectors(node.center,node.p).distanceTo(hit)
        if(d>best)continue
        best=d
        pick={a:c,kind:'coral',node,local:hit.clone().sub(node.p),fish:{name:c.obj.name,position:hit.clone()},magnification:11.2,hit}
      }
    }
    return pick
  }
  function disturb(item){
    if(!item)return
    const {a,kind,arm,hit}=item
    if(kind==='fish')fish.startle(a,hit)
    else if(kind==='anemone')a.push(hit,target.set(0,-.25,-1.7),1.44)
    else if(kind==='coral')soft.touch(hit)
    else a.startle?.(arm)
  }
  return {identify,disturb}
}
