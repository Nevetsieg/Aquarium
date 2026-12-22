import {T,V} from '../src/core.js'
import {reef} from '../src/reef.js'
import {crustaceans} from '../src/crustaceans.js'
import {sandHeight} from '../src/anatomy.js'
import assert from 'node:assert/strict'
const scene=new T.Scene()
reef(scene)
const ground=sandHeight(scene),animals=crustaceans(scene,ground)
const p=new V(),v=new V()
for(const a of animals.filter(a=>a.shrimp)){
  const mesh=a.root.children.find(child=>child.isSkinnedMesh)
  const {detail:d,position:pos,skinIndex:b}=mesh.geometry.attributes
  const gap=new Map()
  let z1=-Infinity,x1=Infinity,z0=Infinity,worst=Infinity
  for(let n=0;n<1380;n++){
    a.move(n/60,1/60)
    if(n%3)continue
    a.root.updateMatrixWorld(true)
    for(let i=0;i<pos.count;i+=17){
      const name=a.rig.bones[b.getX(i)].name
      if(name.startsWith('步足')||name==='指节'||name==='腕节')continue
      mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld)
      z1=Math.max(p.z,z1);z0=Math.min(p.z,z0);x1=Math.min(x1,10-Math.abs(p.x))
      const q=p.y-ground(p.x,p.z)
      const group=name.split(' ')[0]
      gap.set(group,Math.min(q,gap.get(group)??Infinity))
      if(q<worst){worst=q;v.set(n/60,i,d.getX(i))}
    }
  }
  console.log({x1,z1,z0,worst,when:v.toArray(),tris:mesh.geometry.index.count/3,bones:a.rig.bones.length})
  console.log([...gap.entries()].sort((a,b)=>a[1]-b[1]).slice(0,7))
  assert.ok(worst>-.0002&&x1>0&&z1<3&&z0>-3)
  assert.equal(a.rig.bones.filter(b=>b.name.startsWith('腹足')).length,10)
  assert.equal(a.rig.bones.filter(b=>b.name.startsWith('腹节')).length,6)
  assert.ok(mesh.geometry.index.count>=90000*3)
}
