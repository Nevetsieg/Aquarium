import assert from 'node:assert/strict'
import {T,V} from '../src/core.js'
import {reef} from '../src/reef.js'
import {sandHeight} from '../src/anatomy.js'
import {shoreline} from '../src/rubble.js'
import {reefDetail} from '../src/detail.js'

const scene=new T.Scene(),root=reef(scene),ground=sandHeight(root)
const gap=shoreline(root,ground)
const bed=root.getObjectByName('礁脚贝壳与卵石'),m=new T.Matrix4(),v=new V()
const pieces=bed.children.reduce((sum,o)=>sum+o.count,0)
const shells=bed.children.filter(o=>o.name.includes('贝')||o.name==='螺壳').reduce((n,o)=>n+o.count,0)
assert.ok(shells>175&&pieces-shells>950)
let near=0,center=0,front=0,left=0,right=0
for(const o of bed.children){
  const pos=o.geometry.attributes.position
  for(let i=0;i<o.count;i++){
    o.getMatrixAt(i,m)
    const {x,z}=v.setFromMatrixPosition(m)
    const d=gap(x,z)
    assert.ok(d>.025)
    if(d<=.5)near++
    if(Math.abs(x)<.68&&z>-4.55)center++
    if(z>0){
      front++
      if(x<-.68&&x>-2.4)left++
      if(x>.68&&x<2.4)right++
    }
    let low=Infinity,high=-Infinity
    for(let j=0;j<pos.count;j++){
      v.fromBufferAttribute(pos,j).applyMatrix4(m)
      assert.ok(Math.abs(v.x)<10&&v.z<3&&v.z>-9)
      const h=v.y-ground(v.x,v.z)
      low=Math.min(low,h);high=Math.max(high,h)
    }
    assert.ok(low<0&&high>0,o.name+' must be partially buried')
  }
}
assert.ok(near>pieces*.7&&center<pieces*.02&&front>pieces*.3&&left>15&&right>15)
const lod=reefDetail(scene),cam=new T.PerspectiveCamera()
function triangles(pixels,z){
  cam.position.set(0,1,z);cam.updateMatrixWorld()
  lod(cam,pixels,1)
  return bed.children.reduce((sum,o)=>sum+o.count*o.geometry.index.count/3,0)
}
const far=triangles(1600,21),macro=triangles(6200,7)
assert.ok(far<macro*.2)
console.log({pieces,shells,near,center,front,left,right,far,macro})
