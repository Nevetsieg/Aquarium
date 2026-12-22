import {T,V,Shape,group,shader,noise,rgb,clamp,tau,pi,sin,cos,min,max,sqrt} from './core.js'

// Rasterise the actual, displaced rock meshes at sand level. Projecting
// their full silhouette would leave a bare halo underneath overhangs.
export function shoreline(reef,ground){
  const res=36,w=20*res,h=12*res
  const bottom=new Float32Array(w*h).fill(Infinity),top=new Float32Array(w*h).fill(-Infinity)
  const dist=new Float32Array(w*h).fill(1e4)
  const a=new V(),b=new V(),c=new V()
  for(const rock of reef.children){
    if(!rock.userData.rock&&rock.name!=='脑珊瑚')continue
    const {index,attributes}=rock.geometry,xyz=attributes.position
    function vertex(p,i){
      p.fromBufferAttribute(xyz,index.array[i]).add(rock.position)
      p.x=(p.x+10)*res-.5;p.z=(p.z+9)*res-.5
    }
    for(let i=0;i<index.count;i+=3){
      vertex(a,i);vertex(b,i+1);vertex(c,i+2)
      const l=max(0,Math.ceil(min(a.x,b.x,c.x))),r=min(w-1,Math.floor(max(a.x,b.x,c.x)))
      if(l>r)continue
      const t=max(0,Math.ceil(min(a.z,b.z,c.z))),s=min(h-1,Math.floor(max(a.z,b.z,c.z)))
      if(t>s)continue
      const ux=b.x-a.x,uz=b.z-a.z,vx=c.x-a.x,vz=c.z-a.z
      const det=ux*vz-uz*vx
      if(Math.abs(det)<1e-8)continue
      for(let j=t;j<=s;j++)for(let k=l;k<=r;k++){
        const u=((k-a.x)*vz-(j-a.z)*vx)/det,v=((j-a.z)*ux-(k-a.x)*uz)/det
        if(u<0||v<0||u+v>1)continue
        const y=a.y+u*(b.y-a.y)+v*(c.y-a.y),n=j*w+k
        bottom[n]=min(bottom[n],y);top[n]=max(top[n],y)
      }
    }
  }
  // Two sweeps measure clearance to the nearest submerged rock footprint.
  for(let n=0;n<dist.length;n++){
    const x=n%w,z=Math.floor(n/w)
    if(top[n]>0){
      const floor=ground((x+.5)/res-10,(z+.5)/res-9)
      if(bottom[n]<=floor+.113&&top[n]>=floor+.004)dist[n]=0
    }
    if(x)dist[n]=min(dist[n],dist[n-1]+1)
    if(z)dist[n]=min(dist[n],dist[n-w]+1,x?dist[n-w-1]+Math.SQRT2:1e4,x<w-1?dist[n-w+1]+Math.SQRT2:1e4)
  }
  for(let n=dist.length-1;n>=0;n--){
    const x=n%w
    if(x<w-1)dist[n]=min(dist[n],dist[n+1]+1)
    if(n<dist.length-w)dist[n]=min(dist[n],dist[n+w]+1,x?dist[n+w-1]+Math.SQRT2:1e4,x<w-1?dist[n+w+1]+Math.SQRT2:1e4)
  }
  return (x,z)=>dist[clamp(Math.floor((x+10)*res),0,w-1)+w*clamp(Math.floor((z+9)*res),0,h-1)]/res
}

// Convex exterior folds back along the scalloped lip to a paler inner
// valve. Broken shells have an irregular shorter portion of the same fan.
function valve(chip=false){
  const s=new Shape(),ribs=chip?6:14
  s.patch(chip?36:84,chip?12:26,(u,v)=>{
    const a=(u-.5)*(chip?1.79:2.62)
    const fold=.5+.5*cos(tau*ribs*u)
    const split=chip?.83+.23*noise(19*u,2,7)+.06*sin(71*u):1
    const f=1-Math.abs(2*v-1)
    const t=(chip?.33+.67*f:.025+.975*f)*split
    const radial=t*(1.025+.34*cos(2*a)+.035*fold)
    const ear=chip?0:.22*max(0,1-t*6.2)
    const x=sin(a)*(radial*(chip?1.23:1.28)+ear),z=cos(a)*radial-(chip?.84:.68)
    const hollow=v>.5,roll=sin(pi*f)
    const growth=sin(59*t+fold*.5)+.52*cos(101*t)
    const y=.42*max(0,sin(pi*t*.97))**.81*(.31+.69*cos(a))+.079*t*fold+
      .006*growth+(hollow?-.075:.012)*min(1,14*roll,54*u,54*(1-u))
    const tint=rgb(hollow?'#fff5eb':'#ffe1cf')
    const stripe=.78+.19*fold+.055*growth+.044*cos(97*u)
    if(!hollow)tint.lerp(rgb('#a65d4e'),.46*(1-t)+.3*max(0,sin(17*a+sin(7*t))))
    tint.multiplyScalar(hollow?.8+.13*f+.04*fold:stripe+.15*f**7)
    return [new V(x,y,z),tint,u,t]
  },false,true)
  return s.geo()
}

// A logarithmic spire with inflated whorls. Continue the last whorl
// backwards inside the shell so the aperture has a rim and real depth.
function snail(){
  const s=new Shape()
  s.patch(36,134,(u,v,i,j)=>{
    const phi=tau*u,inside=max(0,j-120)/14
    const a=(min(120,j)/120-1)*tau*4.25-1.64*inside
    const opening=.24*cos(phi)+.035*sin(3*phi)+.016*cos(8*phi)
    const turn=a+opening*Math.exp(a*1.6)
    const size=Math.exp(.131*a)
    const ribs=1+.025*cos(11*a+.55*sin(phi))+.021*cos(9*phi+1.6*a)
    const wall=inside?1-.18*min(1,inside*10)-.82*inside:min(1,j*.5)+.042*max(0,j-118)
    const r=wall*ribs*size
    const d=.34*size+.47*r*cos(phi)
    const p=new V(.98-1.41*size+.56*r*sin(phi),d*cos(turn),d*sin(turn))
    const col=rgb('#fff1d2').lerp(rgb('#945141'),clamp(.26+.51*cos(phi*5+.42*cos(a*8))+.3*sin(a*12)))
    if(inside)col.lerp(rgb('#32192b'),inside**.33)
    col.multiplyScalar(.84+.16*size+.054*cos(a*25))
    return [p,col,u,a]
  },true)
  return s.geo()
}

function cobble(seed,rough){
  const s=new Shape()
  s.patch(rough?10:14,rough?7:9,(u,v)=>{
    const a=u*tau,b=(v-.5)*pi
    const l=cos(a)*cos(b),m=sin(b),n=sin(a)*cos(b)
    const w=2.15,k=noise(l*w+seed,m*w,n*w)
    const p=new V(l,m,n).multiplyScalar(1+(rough?.53:.29)*(k-.58)+.094*sin(l*4+m*3))
    if(rough)p.y=clamp(p.y,-.75,.71)
    const c=rgb('#ffffff').multiplyScalar(.82+.21*k+.035*m)
    return [p,c]
  },true,true)
  return s.geo()
}
const pose=`
  C*=instanceColor;
  mat3 basis=mat3(instanceMatrix);
  n=basis*(n/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2])));
  p=(instanceMatrix*vec4(p,1.)).xyz;
`
const nacre=shader(`
  float edge=1.-abs(dot(n,normalize(cameraPosition-P)));
  float bands=cos((U.y<0.?28.:141.)*U.y+noise3(L*11.)*1.35);
  c*=.88+.071*bands+.097*noise3(P*340.);
  if(U.y<0.){
    float fleck=smoothstep(.43,.88,sin(17.*U.y+.81*sin(18.*U.x))*cos(U.x*44.));
    c*=1.-fleck*vec3(.18,.32,.4);
  }
  c+=vec3(.008,.04,.055)*edge;
  gl_FragColor=vec4(lit(c,n,.15,.039,lightMask(P)),1.);
`,{},pose)
const limestone=shader(`
  float rock=fbm(L*3.1+P*15.);
  float fleck=noise3(P*219.);
  float vein=smoothstep(.86,.95,cos(18.*L.y+8.*rock));
  c*=.62+.54*rock+.15*fleck;
  c=mix(c,vec3(.87,.82,.77),.15*vein);
  c*=1.-.33*smoothstep(.72,.86,fleck);
  n=normalize(n+.21*(vec3(fleck,noise3(P*77.),rock)-.5));
  gl_FragColor=vec4(lit(c,n,.053,.019,lightMask(P))*(.74+.26*smoothstep(-.48,.67,L.y)),1.);
`,{},pose)

// One sand-space contact map for all the small items. This keeps small
// crevices shaded even when a pebble is smaller than a sun shadow texel.
function contactMap(){
  const scale=96,w=20*scale,h=12*scale,pixels=new Uint8Array(w*h).fill(255)
  const map=new T.DataTexture(pixels,w,h,T.RedFormat)
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  function stamp(x,z,r,depth,yaw){
    const u=(x+10)*scale-.5,v=(z+9)*scale-.5
    const a=cos(yaw),b=sin(yaw),rx=r*scale,ry=depth*scale
    const span=1.6*max(rx,ry)
    for(let j=max(0,Math.ceil(v-span));j<=min(h-1,v+span);j++){
      for(let i=max(0,Math.ceil(u-span));i<=min(w-1,u+span);i++){
        const s=((i-u)*a-(j-v)*b)/rx,t=((i-u)*b+(j-v)*a)/ry
        const d=s*s+t*t
        if(d<2.56)pixels[i+w*j]*=1-.73*Math.exp(-1.39*d)
      }
    }
  }
  return {map,stamp}
}

export function scatterRubble(reef,ground){
  const gap=shoreline(reef,ground),{map,stamp}=contactMap()
  const bed=group(reef,'礁脚贝壳与卵石')
  const shapes=[valve(),snail(),valve(true),cobble(1,false),cobble(11,true),cobble(19,true)]
  const names=['扇贝壳','螺壳','碎贝片','磨圆卵石','珊瑚石屑','礁石碎块']
  const rows=shapes.map(()=>[])
  const stones=['#958681','#d3c7b1','#c4b598','#a89e91','#a59d90','#746e71','#756558','#baa49b','#8b8886','#e1d7c6','#afa799','#777781']
  const shells=['#fff9ef','#ffe1cc','#f6f1de','#deaf93','#d6c6bd','#eecec3','#fffeff','#e1d7db']
  // Keep the biological random sequence independent of set dressing.
  let seed=3962
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const bins=new Map(),normal=new V(),up=new V(0,1,0),point=new V(),o=new T.Object3D()
  const cell=(x,z)=>Math.floor(x/.46)+64*Math.floor(z/.46)
  function clear(x,z,r){
    const id=cell(x,z)
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const group=bins.get(id+i+j*64)
      if(!group)continue
      for(const b of group)if((x-b.x)**2+(z-b.z)**2<(.93*(r+b.r))**2)return false
    }
    return true
  }
  function place(type,x,z,r,pose=null){
    const stone=type>=3,chip=type===2,spiral=type===1
    const sx=r,sy=r*(stone?.39+.39*rand():.87+.22*rand())
    const sz=r*(stone?.57+.39*rand():.86+.25*rand())
    const palette=stone?stones:shells
    const color=rgb(palette[Math.floor(rand()*palette.length)]).multiplyScalar(.86+.18*rand())
    const yaw=pose?pose[0]:rand()*tau
    normal.set(ground(x-.03,z)-ground(x+.03,z),.06,ground(x,z-.03)-ground(x,z+.03)).normalize()
    o.quaternion.setFromUnitVectors(up,normal)
    o.rotateY(yaw)
    if(pose){
      o.rotateX(pose[1]);o.rotateZ(pose[2])
      color.copy(rgb(pose[3]))
    }else{
      if(!stone&&!spiral&&rand()<(chip?.48:.23))o.rotateZ(pi)
      o.rotateX((rand()-.5)*(stone?.57:chip?.96:.61))
      o.rotateZ((rand()-.5)*(stone?.5:.42))
    }
    o.scale.set(sx,sy,sz)
    o.position.set(x,0,z);o.updateMatrix()
    // Settle against the triangulated bed. An edge of each shell or
    // pebble sinks just into the grains, including upturned valves.
    let y=-Infinity
    const pos=shapes[type].attributes.position
    for(let k=0;k<pos.count;k++){
      point.fromBufferAttribute(pos,k).applyMatrix4(o.matrix)
      y=max(y,ground(point.x,point.z)-point.y)
    }
    const burial=stone?.33+.59*rand():spiral?.16+.29*rand():.066+.093*rand()
    o.position.y=y-burial*sy
    o.updateMatrix()
    rows[type].push({matrix:o.matrix.clone(),color})
    if(!bins.has(cell(x,z)))bins.set(cell(x,z),[])
    bins.get(cell(x,z)).push({x,z,r})
    stamp(x,z,r,sz*(type===0?.81:1),yaw)
  }

  function scatter(count,shell,lo,hi,loose=false){
    for(let i=0,placed=0;i<200*count&&placed<count;i++){
      const r=lo+(hi-lo)*rand()**1.55
      const x=19.48*(rand()-.5)
      const z=rand()<.52?-.58+3.53*rand():-8.74+11.69*rand()
      const d=gap(x,z)
      if(z+r*1.1>2.976||d<.92*r+.016)continue
      // The density falls off away from the contact line. Pockets of
      // mixed grain size break up the band, leaving open stretches of sand.
      const distance=d-r
      if(loose){
        if(distance<.45||distance>1.55)continue
      }else if(distance>1||rand()>Math.exp(-distance/.24))continue
      if(rand()>clamp((noise(1.95*x,3,2.1*z)-.18)*1.69,.13,1))continue
      if(Math.abs(x)<.68&&z>-4.55&&(r>.063||rand()>.21))continue
      if(r>.058){
        if(z>2.07&&z<2.8&&(x<2.14||x>3.32))continue // crab and shrimp tracks
        if((x+3.46)**2+(z-1.87)**2<(.56+r)**2||(x-5.63)**2+(z-1.82)**2<(.52+r)**2)continue
      }
      if(!clear(x,z,r))continue
      const pick=rand()
      const type=shell?(hi<.1?2:pick<.57?0:1):(pick<.4?3:pick<.76?4:5)
      place(type,x,z,r);placed++
    }
  }
  // A few whole valves and exposed openings along both lips of the
  // channel and the front shelves. Keep the grazing lanes between them.
  for(const [type,x,z,r,...pose] of [
    [0,-1.62,1.15,.198,-.31,.43,.09,'#ffe8cd'],
    [1,-1.99,1.46,.151,-.69,-.47,.07,'#ffefe1'],
    [0,-1.15,-.61,.148,.6,.35,-.3,'#ecb4a1'],
    [1,1.39,1.27,.161,-.46,-.24,.05,'#f8e9d3'],
    [0,1.83,1.78,.18,.23,.49,.21,'#faad8e'],
    [0,2.4,2.26,.181,-.63,.32,-.13,'#fff2e4'],
    [1,3.21,2.37,.161,-.71,-.32,-.24,'#f8e5c7'],
    [0,-6.84,2.13,.185,.21,.38,.28,'#ffdfc5'],
    [1,-7.43,1.86,.137,-.52,-.22,.13,'#fee6bb'],
    [0,-8.71,1.54,.166,-.38,.26,.23,'#dca58d'],
    [0,6.83,1.97,.146,.43,.41,-.22,'#fff3da'],
    [1,8.05,1.61,.155,.38,-.3,-.06,'#ffdfc4'],
    [0,8.65,1.49,.175,-.36,.41,.19,'#f5d2b7'],
    [0,-2.84,1.76,.169,.61,.41,.08,'#f3c7bc']
  ])if(gap(x,z)>r&&clear(x,z,r))place(type,x,z,r,pose)
  scatter(86,true,.096,.191)
  scatter(316,false,.072,.149)
  scatter(137,true,.041,.099)
  scatter(895,false,.025,.077)
  scatter(13,true,.076,.133,true)
  scatter(112,false,.027,.077,true)
  for(const [type,items] of rows.entries()){
    const mesh=new T.InstancedMesh(shapes[type],type<3?nacre:limestone,items.length)
    mesh.name=names[type];mesh.userData.deposit=true
    for(const [i,{matrix,color}] of items.entries()){
      mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)
    }
    bed.add(mesh)
  }
  return map
}
