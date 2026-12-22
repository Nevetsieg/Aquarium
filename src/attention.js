import {T,V,clamp,rand,uni,min,exp} from './core.js'

// A small, bounded pool of sinking crumbs. Each particle has one position in
// the water volume, shared by the rendered grain and the fish's mouth test.
export function feeding(scene,water,ground){
  const limit=96,pellets=[],flow=new V(),nose=new V()
  const geo=new T.IcosahedronGeometry(1,1)
  const mat=new T.ShaderMaterial({
    uniforms:{night:uni.night},
    vertexShader:`varying vec3 C;
    void main(){
      C=instanceColor*(.68+.37*normal.y+.22*normal.z);
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec3 C;uniform float night;
      void main(){gl_FragColor=vec4(C*mix(vec3(1.),vec3(.11,.29,.49),night),1.);}`
  })
  const grain=new T.InstancedMesh(geo,mat,limit),m=new T.Matrix4(),color=new T.Color()
  grain.instanceMatrix.setUsage(T.DynamicDrawUsage);grain.setColorAt(0,color)
  grain.count=0;grain.name='细粒鱼食';grain.frustumCulled=false;scene.add(grain)
  const stats={fed:0,eaten:0}
  function feed(pos){
    if(pellets.length>limit-12)pellets.splice(0,pellets.length-limit+12)
    for(let i=0;i<12;i++){
      const p=pos.clone().add(new V(rand(-.17,.17),rand(0,.27),rand(-.18,.18)))
      p.x=clamp(p.x,-9.6,9.6);p.y=clamp(p.y,.62,8.74);p.z=clamp(p.z,-8.6,2.63)
      pellets.push({p,v:new V(rand(-.45,.45),rand(.02,.58),rand(-.5,.5)),
        age:0,r:rand(.0135,.033),spin:rand(0,6.28),color:rand(.48,.86),eaten:false})
      stats.fed++
    }
    water.kick(pos,flow.set(0,-.17,-.05),.37)
    draw()
  }
  function draw(){
    let i=0
    for(const a of pellets){
      if(a.eaten)continue
      const r=a.r*clamp((17-a.age)*.75)
      m.makeRotationFromEuler(spin.set(a.age*2,a.spin,a.age+a.spin))
      m.scale(scale.set(.69*r,r,1.34*r)).setPosition(a.p)
      grain.setMatrixAt(i,m);grain.setColorAt(i++,color.setRGB(1,a.color,.21))
    }
    grain.count=i
    grain.instanceMatrix.needsUpdate=grain.instanceColor.needsUpdate=true
  }
  const spin=new T.Euler(),scale=new V()
  function step(dt){
    if(!pellets.length)return
    for(let i=pellets.length-1;i>=0;i--){
      const a=pellets[i],p=a.p
      a.age+=dt
      if(a.age>17||a.eaten){pellets.splice(i,1);continue}
      water.sample(p,flow)
      flow.y-=.162+2.88*a.r
      a.v.lerp(flow,1-exp(-dt*2.7))
      p.addScaledVector(a.v,dt)
      p.y=clamp(p.y,ground(p.x,p.z)+a.r,8.85)
      p.x=clamp(p.x,-9.8,9.8);p.z=clamp(p.z,-8.83,2.88)
    }
    draw()
  }
  function forage(a){
    if(!pellets.length||a.peck>.34)return null
    const pos=a.fish.position
    nose.set(.47*a.size,0,0).applyQuaternion(a.fish.quaternion).add(pos)
    let best=null,dist=a.k===2?2.45**2:4.7**2
    for(const b of pellets){
      if(b.eaten||b.p.y<(a.k===2?.95:a.k===6||a.k===8?1.98:2.24))continue
      const r=nose.distanceToSquared(b.p)
      if(r<(.117+.095*a.size)**2){
        b.eaten=true;a.peck=1;a.nibbles++;stats.eaten++
        return null
      }
      if(r<dist){dist=r;best=b}
    }
    return best
  }
  return {feed,forage,step,stats,pellets,grain}
}

export function attention(scene,water,ground,fish,critters,moray,garden){
  const food=feeding(scene,water,ground)
  const observers=[...fish.list,...critters,moray]
  const ray=new T.Ray(),hit=new V(),q=new V(),drift=new V()
  let active=false,still=0,far=0
  function leave(){active=false;still=0}
  function point(r,depth,dx=0,dy=0){
    const speed=Math.hypot(dx,dy)
    if(!active||speed>4)still=0
    active=true
    ray.copy(r)
    far=depth?depth.distanceTo(r.origin):1e3
    if(!speed)return
    for(const a of garden){
      const o=a.obj.position
      q.copy(o);q.y+=a.h*.54
      ray.closestPointToPoint(q,hit)
      if(hit.distanceTo(q)>a.r+a.h*.58||hit.distanceTo(ray.origin)>far+a.r+.09)continue
      if(depth&&q.distanceTo(depth)<a.r+a.h*.55)hit.copy(depth)
      drift.set(dx,-dy,-.75).normalize().multiplyScalar(min(1.7,.16+speed*.092))
      a.push(hit,drift,.79)
    }
  }
  function step(dt){
    food.step(dt)
    still+=dt
    for(const a of observers){
      const pos=a.head||a.fish?.position||a.root.position
      const range=a.head?1.55:a.fish?min(2.2,.77+.69*a.size):.85
      let level=0
      if(active&&still>.09&&!(a.flee||a.guard>.2||a.jump>.05||a.hide>.05)){
        ray.closestPointToPoint(pos,q)
        const d=q.distanceTo(pos)
        if(d<range&&ray.origin.distanceTo(q)<far+range*.65){
          level=clamp(2.1*(1-d/range))*clamp((still-.09)*3.15)
          const dz=a.fish?.position?min(.37*a.size,.51):.13
          q.addScaledVector(ray.direction,-dz)
          q.z=clamp(q.z,-8.75,2.82)
          if(a.interest<.03)a.watch.copy(q)
          else a.watch.lerp(q,1-exp(-dt*6.4))
        }
      }
      a.interest+=(level-a.interest)*(1-exp(-dt*(level>a.interest?3.5:2.45)))
    }
  }
  return {...food,step,point,leave,ray,get active(){return active}}
}
