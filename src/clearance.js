import {V,T,clamp,max,min} from './core.js'
const key=(x,y,z)=>x+256*y+65536*z
const index=(x,spacing)=>Math.floor(x/spacing)
// Rest-space broad phase. These contacts constrain *relative* normal motion,
// preserving intentional attachment to a rock but stopping a crossing or swap.
export function buildClearance(scene,colonies,garden){
  const grid=new Map(),fixed=new Map(),barriers=new Map(),pairs=[]
  const inert={p:new V(),v:new V(),flexible:0}
  const spacing=.54,p=new V(),d=new V(),rv=new V(),world=new V(),close=new V()
  const cell=p=>key(index(p.x,spacing),index(p.y,spacing),index(p.z,spacing))
  function add(map,id,obj){
    if(!map.has(id))map.set(id,[])
    map.get(id).push(obj)
  }
  function tentacleObstacle(point,rad,node){
    if(!garden.some(a=>a.obj.position.distanceToSquared(point)<(a.r+a.h+.48)**2))return
    const radius=rad+.053,reach=radius+(node.flexible?.24:0)
    for(let i=index(point.x-reach,.29);i<=index(point.x+reach,.29);i++)
      for(let j=index(point.y-reach,.29);j<=index(point.y+reach,.29);j++)
        for(let k=index(point.z-reach,.29);k<=index(point.z+reach,.29);k++)
          add(barriers,key(i,j,k),{point,radius,node})
  }
  scene.updateMatrixWorld(true)
  const occupied=new Set()
  scene.traverse(o=>{
    if(!o.userData.rock&&o.name!=='石窟岩壁'&&o.name!=='贝壳')return
    const a=o.geometry.attributes.position
    for(let j=0;j<a.count;j+=3){
      p.fromBufferAttribute(a,j).applyMatrix4(o.matrixWorld)
      if(p.y<.24)continue
      const hash=key(index(p.x,.126),index(p.y,.126),index(p.z,.126))
      if(occupied.has(hash))continue
      occupied.add(hash)
      const location=p.clone()
      add(fixed,cell(p),location)
      tentacleObstacle(location,.062,inert)
    }
  })
  const near=map=>(id,fn)=>{
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
      const group=map.get(id+key(i,j,k))
      if(group)for(const obj of group)fn(obj)
    }
  }
  const adjacent=near(grid),stones=near(fixed)
  function pair(a,b,from,to,r){
    d.subVectors(from,to)
    const gap=d.length()
    if(gap<.0001||gap>r+.27)return
    const f=a.flexible+b.flexible
    if(!f||gap>r+.318*f)return
    pairs.push({a,b,axis:d.clone().divideScalar(gap),room:max(.004,gap-r),wa:a.flexible/f,wb:b.flexible/f})
  }
  for(const col of colonies)for(const node of col.nodes)if(node.occupied){
    const mid=node.center,id=cell(mid)
    adjacent(id,other=>{
      if(other.col!==col)pair(node,other.node,mid,other.node.center,.96*(col.radius+other.col.radius))
    })
    add(grid,id,{node,col})
    tentacleObstacle(mid,col.radius*.84,node)
    if(!node.flexible)continue
    let best=null,dist=.48**2
    stones(id,pt=>{
      const r=mid.distanceToSquared(pt)
      if(r<dist){dist=r;best=pt}
    })
    if(best)pair(node,inert,mid,best,col.radius+.052)
  }
  // Many samples cover the same rock face. Count that face once, and do
  // not eject a tentacle from the stone to which it was originally attached.
  // Return a compliant contact load; positional corrections here used to
  // become artificial velocity after the arc-length pass.
  const anchor=new V()
  function barrier(path,origin,dt){
    for(let j=3;j<path.length;j++){
      const q=path[j]
      world.addVectors(q.p,origin)
      const group=barriers.get(key(index(world.x,.29),index(world.y,.29),index(world.z,.29)))
      if(!group)continue
      anchor.addVectors(q.rest,origin)
      let best=0,other=null
      for(const {point,radius,node} of group){
        d.copy(world).sub(point).sub(node.p)
        const r2=d.lengthSq()
        if(r2>=radius*radius||r2<1e-8)continue
        const r=Math.sqrt(r2)
        const depth=Math.sqrt(min(radius*radius,anchor.distanceToSquared(point)))-r
        if(depth<=best)continue
        best=depth;other=node
        close.copy(d).multiplyScalar(min(.036,depth)/r)
      }
      if(!other)continue
      q.contact.add(close)
      if(other.flexible)other.v.addScaledVector(close,-dt*5.4*other.flexible)
    }
  }
  const stats={pairs:pairs.length,contacts:0,correction:0}
  function solve(precision=1){
    const passes=[1,3,5][precision]
    for(let iter=0;iter<passes;iter++){
      let maximum=0
      for(const {a,b,axis,room,wa,wb} of pairs){
        const penetration=(b.p.x-a.p.x)*axis.x+(b.p.y-a.p.y)*axis.y+(b.p.z-a.p.z)*axis.z-room
        if(penetration<=.00005)continue
        maximum=max(maximum,penetration)
        a.p.addScaledVector(axis,wa*penetration)
        b.p.addScaledVector(axis,-wb*penetration)
        const approaching=max(0,rv.subVectors(b.v,a.v).dot(axis))
        a.v.addScaledVector(axis,wa*approaching)
        b.v.addScaledVector(axis,-wb*approaching)
        stats.contacts++;stats.correction=max(stats.correction,penetration)
      }
      if(maximum<.00014)break
    }
    for(const c of colonies)for(let i=0;i<c.nodes.length;i++){
      const node=c.nodes[i]
      if(!node.flexible)continue
      const v=node.p.clampLength(0,(c.K<60?.305:.107)*node.flexible)
      c.array[4*i]=T.DataUtils.toHalfFloat(v.x)
      c.array[4*i+1]=T.DataUtils.toHalfFloat(v.y)
      c.array[4*i+2]=T.DataUtils.toHalfFloat(v.z)
    }
  }
  return {barrier,solve,stats,pairs}
}
