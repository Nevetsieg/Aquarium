import {T,V} from './core.js'

// Share the full displaced surface, pigmentation and normals across all
// views. Only the triangle index changes. Every patch retains its boundary
// rings, and all polyp anchors remain independent of tessellation.
function reduce(g,stride){
  const indices=[],patches=g.surfaces
  for(let n=0;n<patches.length;n+=4){
    const first=patches[n],w=patches[n+1],h=patches[n+2],rev=patches[n+3]
    const columns=Math.min(w,Math.max(4,Math.ceil(w/stride)))
    const rows=Math.min(h,Math.max(h<=2?1:3,Math.ceil(h/stride)))
    for(let j=0;j<rows;j++){
      const lo=first+Math.round(j*h/rows)*(w+1)
      const hi=first+Math.round((j+1)*h/rows)*(w+1)
      for(let i=0;i<columns;i++){
        const a=Math.round(i*w/columns),b=Math.round((i+1)*w/columns)
        if(rev)indices.push(lo+a,hi+a,lo+b,hi+a,hi+b,lo+b)
        else indices.push(lo+a,lo+b,hi+a,hi+a,lo+b,hi+b)
      }
    }
  }
  const proxy=new T.BufferGeometry()
  proxy.setIndex(indices)
  for(const [name,attr] of Object.entries(g.attributes))proxy.setAttribute(name,attr)
  proxy.boundingSphere=g.boundingSphere;proxy.boundingBox=g.boundingBox
  proxy.calices=g.calices
  return proxy
}
export function reefDetail(scene){
  const surfaces=[],tmp=new V()
  scene.traverse(o=>{
    if(!o.isMesh||o.isSkinnedMesh||!o.geometry.surfaces)return
    const g=o.geometry
    if(o.userData.deposit){
      // These small objects share six draw calls. Select for the nearest
      // shoreline so that macro views keep the sculpted lip and whorls.
      surfaces.push({o,center:new V(0,.24,2.6),radius:.21,threshold:440,full:g,mid:reduce(g,2),far:reduce(g,4),level:1})
      delete g.surfaces
      return
    }
    if(o.isInstancedMesh||(!o.userData.rock&&!g.calices))return
    if(!g.boundingSphere)g.computeBoundingSphere()
    const center=o.localToWorld(g.boundingSphere.center.clone())
    const radius=g.boundingSphere.radius
    const threshold=o.userData.rock?176:o.name==='脑珊瑚'?135:218
    surfaces.push({o,center,radius,threshold,full:g,mid:reduce(g,2),far:reduce(g,4),level:1})
    delete g.surfaces
  })
  return (camera,pixels,quality)=>{
    for(const s of surfaces){
      const z=-tmp.copy(s.center).applyMatrix4(camera.matrixWorldInverse).z
      const value=pixels/Math.max(.5,z-.32*s.radius)/s.threshold
      const top=quality===2?.75:quality===0?1.39:1
      const level=value>top*(s.level===2?.91:1)?2:value>top*(s.level>=1?.32:.36)?1:0
      s.o.geometry=level===2?s.full:level===1?s.mid:s.far
      s.level=level
    }
  }
}
