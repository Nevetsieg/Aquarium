import {T,V,Shape,group,mesh,shader,rand,noise,clamp,mix,pi,tau,sin,cos,pow,max,abs,rgb,sqrt} from './core.js'
import {scatterRubble} from './rubble.js'
import {labyrinth} from './labyrinth.js'
import {sandHeight,sandColumns,sandRows} from './anatomy.js'
export const reefs=[]
const rockMat=shader(`
  float s=lightMask(P);
  float q=fbm(P*3.4),v=fbm(P*11.);
  vec3 dark=vec3(.093,.074,.16);
  c=mix(dark,vec3(.51,.265,.47),smoothstep(.39,.66,q));
  c=mix(c,vec3(.28,.39,.33),smoothstep(.57,.76,v));
  vec3 surface=coating(L*.83,n,vec2(1.));
  vec3 calcite=coating(L*2.7+.3,n,vec2(1.));
  c=mix(c,surface*vec3(.72,.67,.95),.71);
  c*=.64+.52*calcite+.26*noise3(P*37.);
  c*=.84+.23*smoothstep(.36,.64,noise3(P*14.));
  c*=.65+.48*smoothstep(.32,.54,v);
  vec3 eye=normalize(cameraPosition-P);
  vec3 shift=eye-n*dot(n,eye);
  vec3 mossP=P;
  for(int j=0;j<4;j++){
    float fuzz=noise3(mossP*65.);
    mossP-=shift*.004*(1.-fuzz);
  }
  float turf=smoothstep(.44,.67,noise3(mossP*2.7)+.33*(noise3(mossP*11.)-.5))*smoothstep(-.17,.54,n.y);
  vec3 algal=mix(vec3(.091,.146,.114),vec3(.39,.52,.217),noise3(mossP*71.));
  c=mix(c,algal*(.62+.54*calcite.g+.22*v),turf*.68);
  n=normalize(n+.55*(vec3(noise3(P*18.),noise3(P*21.),noise3(P*30.))-.5));
  gl_FragColor=vec4(lit(c,n,.03,0.,s),1.);
`)
const turfMat=shader(`
  float h=U.y;
  vec3 litTip=lit(c*(.55+.55*h),n,.08,.092,lightMask(P));
  gl_FragColor=vec4(litTip,1.);
`,{},`
  vec3 stem=normal;
  p+=stem*uv.y*uv.y*.007*sin(t*1.73+position.x*5.+position.z);
  p.x+=uv.y*uv.y*.006*surge*sin(position.z*5.+t*1.2);
`)
function addTurf(obj,seed){
  // Root small tapered ribbons in the actual displaced faces. The base tint
  // uses the same patch field as the parallax pass on the rock.
  const {position,normal}=obj.geometry.attributes,s=new Shape()
  const p=new V(),n=new V(),q=new V(),a=new V(),b=new V(),up=new V(0,1,0)
  let state=Math.round(seed*87981)
  const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
  for(let i=1;i<position.count;i+=2){
    p.fromBufferAttribute(position,i);n.fromBufferAttribute(normal,i)
    if(n.y<-.09||p.y<-.09)continue
    q.addVectors(p,obj.position)
    const density=noise(q.x*2.7,q.y*2.7,q.z*2.7)+.33*(noise(q.x*11,q.y*11,q.z*11)-.5)
    if(density<.53||random()>.6+.29*n.y)continue
    if(Math.abs(n.y)>.993)a.set(1,0,0)
    else a.crossVectors(up,n).normalize()
    b.crossVectors(n,a).normalize()
    const tip=rgb('#a4b95d').lerp(rgb('#3e9776'),random()*.83)
    const base=rgb('#2c563e')
    for(let k=0;k<3;k++){
      const phi=random()*tau,h=(.012+.027*random())*(.73+.54*(density-.45)),r=.0029+random()*.0027
      const origin=p.clone().addScaledVector(a,.011*(random()-.5)).addScaledVector(b,.011*(random()-.5)).addScaledVector(n,-.004)
      const dir=a.clone().multiplyScalar(cos(phi)).addScaledVector(b,sin(phi))
      const side=new V().crossVectors(n,dir)
      s.patch(1,2,(u,v)=>[origin.clone().addScaledVector(n,h*v).addScaledVector(dir,.52*h*v*v).addScaledVector(side,(2*u-1)*r*(1-.88*v)),base.clone().lerp(tip,v)])
    }
  }
  if(s.idx.length)mesh(obj,s.geo(),turfMat,'礁面青苔').userData.turf=true
}
const sandMat=shader(`
  // One 4K tile spans 0.531 m. A second rotated sample breaks the
  // repeat while preserving both the scale and the handedness of the normal.
  vec2 ground=P.xz*vec2(1.,-1.);
  vec2 st=ground/3.72;
  mat2 rot=mat2(.8,.6,-.6,.8);
  vec2 alt=rot*st*.942+.33;
  float blend=smoothstep(.35,.68,noise3(vec3(ground*.57,6.3)));
  vec3 chip=mix(texture2D(sandAlbedo,st).rgb,texture2D(sandAlbedo,alt).rgb,blend);
  vec2 slope=mix(texture2D(sandNormal,st).rg-.5,transpose(rot)*(texture2D(sandNormal,alt).rg-.5),blend);
  float cover=.95+.077*noise3(P*4.)+.042*(noise3(P*75.)-.5);
  float speck=length(slope);
  c=chip*vec3(.976,.99,1.049)*cover*(1.-.275*speck);
  c*=texture2D(depositAO,(P.xz+vec2(10.,9.))/vec2(20.,12.)).r;
  n=normalize(n+vec3(slope.x,0.,-slope.y)*1.95);
  float occ=0.;
  for(int j=0;j<11;j++){
    vec4 body=seabed[j];
    vec2 d=P.xz-body.xy;
    if(abs(d.x)>.96 || abs(d.y)>.68)continue;
    float height=body.w;
    vec2 delta=(d-vec2(.092,-.041)*height)/(body.z*(.8+.39*height));
    delta*=j>8?vec2(1.95,6.6):vec2(3.2,4.36);
    occ+=.47*exp(-dot(delta,delta)-1.44*height);
    if(j<9&&height<.41){
      for(int k=0;k<8;k++){
        vec3 pad=feet[j*8+k];
        vec2 shift=(P.xz-pad.xy)*23.;
        occ+=.38*pad.z*exp(-dot(shift,shift));
      }
    }
  }
  gl_FragColor=vec4(lit(c,n,.05,.025,lightMask(P))*(1.-min(.61,occ)*vec3(1.,.92,.74)),1.);
`)
const gravelMat=shader(`
  float grain=fbm(L*4.3);
  vec3 sand=materialPatch(P.xz*1.72,vec2(1.));
  c*=.49+.32*grain+.39*sand+.12*noise3(P*231.);
  vec3 cn=normalize(n+.17*(vec3(grain,noise3(L*6.),noise3(L*9.))-.5));
  vec3 color=lit(c,cn,.059,.058,lightMask(P));
  gl_FragColor=vec4(color*(.73+.27*smoothstep(-.25,.84,L.y)),1.);
`,{},`
  C=instanceColor;
  float shape=.82+.29*noise3(1.8*position+instanceMatrix[3].xyz*22.);
  n=normalize(position+.24*normal);
  mat3 basis=mat3(instanceMatrix);
  n=basis*(n/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2])));
  p=(instanceMatrix*vec4(p*shape,1.)).xyz;
`)
const beds=Array.from({length:11},()=>new T.Vector4(100,0,1,1))
const feet=Array.from({length:72},()=>new V())
sandMat.uniforms.seabed={value:beds};sandMat.uniforms.feet={value:feet}
sandMat.fragmentShader='uniform vec4 seabed[11]; uniform vec3 feet[72]; uniform sampler2D sandAlbedo,sandNormal,depositAO; '+sandMat.fragmentShader
// Local occlusion close to the sand, especially at the IK tips. It fades during lift-off.
export function footShadows(animals,slugs){
  for(let i=0;i<animals.length;i++){
    const a=animals[i],p=a.root.position
    beds[i].set(p.x,p.z,a.size,a.swim)
    for(let k=0;k<a.legs.length;k++){
      const leg=a.legs[k],v=leg.world
      feet[8*i+k].set(v.x,v.z,(leg.grounded?1:.1)*max(0,1-a.swim*6))
    }
  }
  for(const [j,a] of slugs.entries()){
    const p=a.root.position
    beds[j+animals.length].set(p.x,p.z+.05,a.root.scale.x,0)
  }
}
const twigMat=shader(`
  float s=lightMask(P),d=noise3(P*42.);
  vec3 detail=coating(L*1.68,n,vec2(0.,1.));
  float polyp=dot(detail,vec3(.32,.54,.14));
  float sediment=fbm(L*6.4);
  c*=.58+.71*polyp+.15*sediment;
  c=mix(c,c*vec3(1.04,1.12,1.15)+.04,smoothstep(.59,.87,polyp));
  c+=vec3(.047,.031,.023)*smoothstep(.33,.79,sediment);
  n=normalize(n+vec3(dFdx(polyp),dFdy(polyp),0.)*.51);
  c*=.72+.46*d+.16*noise3(P*73.);
  n=normalize(n+.23*(vec3(d,noise3(P*36.),noise3(P*51.))-.5));
  gl_FragColor=vec4(lit(c,n,.1,.1+.11*U.y,s),1.);
`)
const shelfMat=shader(`
  float f=noise3(P*41.);
  vec3 tissue=reefPatch(L.xz*.87+L.y*.46,vec2(1.,0.));
  c*=.47+vec3(.39,.47,.52)*tissue+.34*coating(L*2.65,n,vec2(0.,1.));
  n=normalize(n+vec3(dFdx(tissue.g),0.,dFdy(tissue.g))*.74);
  c*=.9+.29*f+.18*noise3(P*19.);
  c+=vec3(.079,.075,.086)*smoothstep(.968,1.,U.y);
  c*=.93+.09*sin(U.x*450.+6.*U.y+noise3(P*6.)*4.);
  gl_FragColor=vec4(tissueLight(c,n,.13,.075+.05*smoothstep(.96,1.,U.y),lightMask(P),mix(.092,.014,U.y),.55),1.);
`)
const brainMat=shader(`
  vec3 dir=normalize(L);
  vec2 coord=dir.xy/(1.32+.81*dir.z)*.72+.1*P.xy;
  vec3 tissue=reefPatch(U,vec2(0.,1.));
  float ring=texture2D(maze,coord).r;
  float ridge=ridgeAt(U);
  c*=.68+.46*coating(L*2.4,n,vec2(0.,1.));
  float stripe=sin(419.*(coord.x+coord.y)+ring*2.);
  c=mix(c*vec3(.17,.18,.28),c,ridge)*(.8+.21*noise3(L*92.)+.084*stripe);
  c+=vec3(.19,.21,.17)*pow(ridge,3.);
  vec3 dn=dFdx(tissue.g)*normalize(dFdx(P))+dFdy(tissue.g)*normalize(dFdy(P));
  c*=.81+.34*tissue+.079*ring;
  vec3 rounded=normalize(n-.83*dn);
  gl_FragColor=vec4(lit(c,rounded,.18,.117,lightMask(P)*(.76+.24*ridge)),1.);
 `,{},`
  vec3 center=modelMatrix[3].xyz;
  U=mazeUV(L,center);
  vec3 tangent=normalize(cross(n,abs(n.y)<.8?vec3(0.,1.,0.):vec3(1.,0.,0.)));
  vec3 across=cross(n,tangent);
  float e=.013;
  vec2 slope=vec2(brainRidge(L+tangent*e,center)-brainRidge(L-tangent*e,center),
                  brainRidge(L+across*e,center)-brainRidge(L-across*e,center));
  n=normalize(n-(tangent*slope.x+across*slope.y)*(.088/(2.*e)));
  p+=normalize(L)*.091*(ridgeAt(U)-.52);
`,{maze:{value:labyrinth()}})
brainMat.fragmentShader='uniform sampler2D maze; '+brainMat.fragmentShader
export function stone(parent,x,y,z,r,h,d,mat=rockMat,tint='#fff'){
  const seed=rand(1,99),s=new Shape(),brain=mat===brainMat
  const width=brain?384:z< -3?88:148,height=brain?208:z< -3?48:82
  s.patch(width,height,(u,v)=>{
    const a=u*tau,b=(v-.5)*pi
    let l=cos(b)*cos(a),k=sin(b),m=cos(b)*sin(a)
    const w=2.3
    let q=(noise(seed+l*w,k*w,m*w)-.5)*.49+(noise(seed+l*6,k*6,m*6)-.5)*.23+(noise(seed+l*17,k*17,m*17)-.5)*.13
    if(!brain)q+=(noise(seed+32*l,32*k,32*m)-.5)*.064+(noise(49*l,49*k,seed+49*m)-.5)*.029
    let scale=1+q*(brain?.23:1)
    return [new V(l*r,k*h,m*d).multiplyScalar(scale),rgb(tint)]
  },true,true)
  if(brain){
    const count=Math.floor(610*r*r),p=new V(),axis=new V(),c=rgb(tint)
    for(let i=0;i<count;i++){
      const lat=Math.asin((i+.5)*2/count-1)
      const row=Math.round(height*(.5+lat/pi)),column=Math.floor((i*.618033989%1)*width)
      p.fromArray(s.p,3*(row*(width+1)+column))
      axis.set(p.x/(r*r),p.y/(h*h),p.z/(d*d)).normalize()
      s.polyp(p,axis,.022+.011*noise(i,5,7),c)
    }
  }else reefs.push([x,y,z,r,h,d])
  const obj=mesh(parent,s.geo(),mat,brain?'脑珊瑚':'紫色珊瑚藻活石',x,y,z)
  if(!brain){
    obj.userData.rock=true
    if(z> -4)addTurf(obj,seed)
  }
  return obj
}
function tube(s,pts,radii,colors,sides=7){
  const axis=new V(),a=new V(1,0,0),b=new V()
  s.patch(sides,pts.length-1,(u,v,i,j)=>{
    if(!i){
      axis.subVectors(pts[Math.min(j+1,pts.length-1)],pts[max(j-1,0)]).normalize()
      if(abs(axis.dot(a))>.98)a.set(0,0,1)
      b.crossVectors(a,axis).normalize();a.crossVectors(axis,b).normalize()
    }
    const p=pts[j].clone().addScaledVector(a,radii[j]*cos(tau*u)).addScaledVector(b,radii[j]*sin(tau*u))
    return [p,colors[j]]
  },true)
}
function acro(parent,x,y,z,r,h,base,tip,count,thickness=.066){
  const s=new Shape(),a=rgb(base),b=rgb(tip),off=rand(0,6)
  // Corallites follow the sprig tangent; raised rims encircle recessed mouths.
  function cups(pts,rad,tint,levels){
    const v=new V(),l=new V(),u=new V()
    const rings=levels===2?54:levels===1?17:4
    for(let i=0;i<rings;i++){
      const along=.13+.789*i/rings,section=along<.29?0:along<.58?1:along<.82?2:3
      const t=(along-[0,.29,.58,.82][section])/[.29,.29,.24,.135][section]
      const theta=i*2.3999+off+sin(i*7.7)*.23
      const origin=pts[section].clone().lerp(pts[section+1],t)
      v.subVectors(pts[section+1],pts[section]).normalize()
      l.set(cos(theta),0,sin(theta))
      u.crossVectors(v,l).normalize();l.crossVectors(u,v).normalize()
      const axis=l.clone().addScaledVector(v,.86).normalize()
      const q=origin.addScaledVector(l,rad*(.88-.23*along))
      const w=rad*(levels===2?.233:levels===1?.323:.41)
      const lip=q.clone().addScaledVector(axis,w*1.95)
      const color=tint.clone().lerp(b,.27+.57*along)
      s.polyp(lip,axis,w*1.105,color)
      tube(s,[q,lip,lip.clone().addScaledVector(axis,-w*.31)],[w,w*.89,w*.31],[tint,color,color.clone().multiplyScalar(.43)],7)
    }
  }
  function sprig(p,dir,len,rad,depth,shade){
    const c=a.clone().multiplyScalar(shade),pts=[],rs=[],cs=[]
    let sway=rand(-1,1)*.18
    for(let i=0;i<6;i++){
      const v=[0,.29,.58,.82,.955,1][i]
      const q=p.clone().addScaledVector(dir,len*v)
      q.x+=sway*len*sin(v*pi);q.y+=len*.17*v*v
      pts.push(q);rs.push(rad*[1,.96,.85,.8,.65,.14][i])
      cs.push(c.clone().lerp(b,pow(v,4)*.98).multiplyScalar(.59+.41*v))
    }
    tube(s,pts,rs,cs,depth?10:7)
    s.polyp(pts[5],pts[5].clone().sub(pts[4]).normalize(),rad*.64,cs[5])
    if(depth){
      const num=depth===2?6:3
      for(let j=0;j<num;j++){
        const ang=off+j*2.4+rand(-.6,.6)
        const q=pts[1+j%3]
        const d=new V((depth===2?.87:.69)*cos(ang),rand(.49,1.02),.79*sin(ang)).addScaledVector(dir,.4).normalize()
        sprig(q,d,len*rand(.32,.61),rad*rand(.43,.75),depth-1,shade*1.07)
      }
    }
    cups(pts,rad,c,depth)
    if(!depth||depth===1)for(let k=0;k<5;k++){
      const phi=k*2.4+off,t=rand(.16,.88)
      const q=pts[1].clone().lerp(pts[4],t),dir2=new V(cos(phi),.82,sin(phi)).normalize()
      const end=q.clone().addScaledVector(dir2,rad*1.49)
      tube(s,[q,end,end.clone().addScaledVector(dir2,rad*.28)],[rad*.53,rad*.44,.004],[c,c.clone().lerp(b,.38),b],6)
    }
  }
  for(let i=0;i<count;i++){
    const t=sqrt((i+.3)/count),phi=i*2.4+off,sx=r*cos(phi)*t,sz=r*sin(phi)*t*.75
    const p=new V(.61*sx,-.08-.18*t,sz*.54)
    const v=new V(sx*.45,h*rand(.55,.79)*(1-.29*t*t),sz*.45)
    sprig(p,v.clone().normalize(),v.length(),thickness*rand(.72,1.3),2,rand(.78,1.07))
  }
  return mesh(parent,s.geo(),twigMat,'鹿角珊瑚',x,y,z)
}
function fan(parent,x,y,z,r,h,base,tip){
  const s=new Shape(),a=rgb(base),b=rgb(tip)
  function branch(p,angle,len,rad,depth){
    let pts=[p],rs=[rad],cs=[a],q=p
    for(let i=1;i<=5;i++){
      angle+=rand(-.26,.26)-angle*.041
      q=q.clone().add(new V(sin(angle)*r,cos(angle)*h,rand(-.34,.34)).multiplyScalar(len/5))
      pts.push(q);rs.push(rad*(1-i*.083));cs.push(a.clone().lerp(b,rand(0,.27)))
      if(depth<3&&i%2){
        const e=q.clone().add(new V(rand(-.03,.03),.027,.023))
        const axis=e.clone().sub(q).normalize(),mouth=e.clone().addScaledVector(axis,.004)
        const shade=a.clone().lerp(b,.32)
        s.polyp(mouth,axis,.021+.0105*noise(e.x*20,e.y*20,e.z*20),b)
        tube(s,[q,q.clone().lerp(e,.67),mouth,e],[.008,.014,.013,.008],[a,shade,shade.clone().lerp(b,.43),shade],8)
      }
    }
    tube(s,pts,rs,cs,8)
    if(!depth)return
    for(let j=0;j<3;j++){
      const side=j===0?-1:j===1?1:0
      branch(pts[[3,4,5][j]],angle+side*rand(.31,.82),len*rand(.57,.94),rad*.69,depth-1)
    }
  }
  for(let i=-3;i<=3;i++)branch(new V(i*.042,0,rand(-.3,.3)),i*.42,rand(.29,.45),.047,4)
  mesh(parent,s.geo(),twigMat,'海扇',x,y,z)
}
function plates(parent,x,y,z,r,base,edge,n=5){
  const s=new Shape(),a=rgb(base),b=rgb(edge)
  const shelves=[]
  for(let i=0;i<n;i++){
    let phi=rand(0,6),radius=r*rand(.81,1.05)*(1-i*.058)
    const around=240
    s.patch(around,37,(u,t,column,j)=>{
      const v=j<=18?j/18:(37-j)/18
      const q=u*tau,l=cos(q),k=sin(q)
      const h=noise(l*3,k*3,phi)-.5,irregular=1+.25*h+.053*sin(q*5+phi)+.04*sin(q*13+phi)+.016*sin(q*23+phi)
      let w=radius*v*irregular
      const p=new V(l*w+.26*cos(phi),i*.25+radius*v*(.16+.14*h+.061*sin(q*4+phi)+.028*sin(q*11+phi)+.011*sin(q*21+phi)+.009*sin(q*31+phi))+.096*v**6,k*w*.75+.15*sin(phi))
      if(j>=19)p.y-=.023+.073*(1-v)
      else if(j>2&&column<around&&column%max(2,Math.round(3.43/(v*radius)))===Math.floor(noise(i*13,j*5,10)*2))
        shelves.push([s.p.length/3,j,around+1])
      return [p,a.clone().lerp(b,pow(v,10)).multiplyScalar(.78+.18*v+.12*sin(phi)),u,v]
    },true)
  }
  const g=s.geo(),p=new V(),axis=new V(),c=rgb(edge)
  const adj=new V()
  for(const [id,row,stride] of shelves){
    p.fromBufferAttribute(g.attributes.position,id)
    p.lerp(adj.fromBufferAttribute(g.attributes.position,id+1),.85*noise(id,2,4))
    if(row<18)p.lerp(adj.fromBufferAttribute(g.attributes.position,id-stride),.46*noise(4,id,1))
    axis.fromBufferAttribute(g.attributes.normal,id)
    if(axis.y<0)axis.negate()
    s.polyp(p,axis,.015+.014*noise(id,2,id*3),c.clone().lerp(a,.39))
  }
  g.calices=new Float32Array(s.calices)
  mesh(parent,g,shelfMat,'层状蔷薇珊瑚',x,y,z)
}
const zoaMat=shader(`
  float a=sin(U.x*113.097);
  c*=.78+.12*a+.26*coating(L*2.7,n,vec2(0.,1.));
  c=mix(vec3(.1,.04,.16),c,smoothstep(.025,.19,U.y));
  vec2 axis=vec2(cos(U.x*6.283),sin(U.x*6.283));
  vec3 tissue=reefPatch(vec2(.51,.46)+axis*min(.42,U.y*.48),vec2(1.));
  c*=.49+.72*max(tissue.g,tissue.b);
  c=mix(c,tissue*vec3(1.,.85,1.),.29);
  c+=.11*exp(-abs(U.y-.58)*34.);
  gl_FragColor=vec4(tissueLight(c,n,.09,.19,lightMask(P),.046,.65),1.);
`)
function zoa(parent,x,y,z,r,base,edge){
  let s=new Shape()
  for(let i=0;i<155;i++){
    const a=i*2.4,q=sqrt(i/155),p=new V(cos(a)*q,.57*sqrt(1-q*q),sin(a)*q*.75).multiplyScalar(r)
    const axis=new V(p.x,p.y+.13,p.z+.22).normalize()
    const l=new V().crossVectors(axis,new V(0,0,1)).normalize(),k=new V().crossVectors(axis,l)
    let w=r*rand(.072,.104),c=rgb(base).multiplyScalar(rand(.67,1.09))
    s.polyp(p,axis,w,c)
    s.patch(36,5,(u,v,j,m)=>{
      const f=u*tau,b=w*[.01,.26,.61,.8,j%2?.94:1.08,.6][m]
      return [p.clone().addScaledVector(l,b*cos(f)).addScaledVector(k,b*sin(f)).addScaledVector(axis,[.01,.02,.025,.02,j%2?.025:.037,-.13][m]),m<3?c:m===5?c.clone().multiplyScalar(.22):rgb(edge)]
    },true,true)
  }
  mesh(parent,s.geo(),zoaMat,'纽扣珊瑚',x,y,z)
}
// Conservative column heights used for fish look-ahead steering.
export function bathymetry(scene){
  const heights=new Float32Array(121*73),p=new V()
  scene.updateMatrixWorld(true)
  scene.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh)return
    const a=o.geometry.attributes.position
    for(let i=0;i<a.count;i+=2){
      p.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld)
      const x=Math.round((p.x+10)*6),z=Math.round((p.z+9)*6)
      if(x>=0&&x<=120&&z>=0&&z<=72)heights[x+121*z]=max(p.y,heights[x+121*z])
    }
  })
  return (x,z,r=.14)=>{
    let h=0
    for(let k=max(0,Math.round((z+9-r)*6));k<=Math.min(72,Math.round((z+9+r)*6));k++)
      for(let j=max(0,Math.round((x+10-r)*6));j<=Math.min(120,Math.round((x+10+r)*6));j++)
        h=max(h,heights[j+121*k])
    return h
  }
}
export function reef(scene){
  reefs.length=0
  const parent=group(scene,'礁盘')
  const s=new Shape()
  s.patch(sandColumns,sandRows,(u,v)=>{
    const x=(u-.5)*20,z=3-v*12
    // Low windrows between the ledges. Keep the grazing-angle silhouette
    // continuous. Grain-sized relief comes from the matched normal field.
    const swell=.086*(noise(.66*x,z*.83,0)-.5)
    const wave=.007*sin(z*6.37+1.35*sin(x*1.36)+2.53*noise(x*.68,z*.9,2))
    const grain=.009*(noise(x*4.4,z*4.4,1)-.5)
    return [new V(x,.187+swell+wave+grain,z),rgb('#fff')]
  })
  mesh(parent,s.geo(),sandMat,'珊瑚砂')
  const ground=sandHeight(parent)
  const gravel=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),gravelMat,4800)
  gravel.name='砂砾与碎贝'
  const o=new T.Object3D()
  for(let i=0;i<gravel.count;i++){
    const x=rand(-9.97,9.97),z=Math.abs(x)<1.9?rand(-5.4,2.97):rand(1.05,2.97),r=.004+.018*rand()**1.8
    o.position.set(x,ground(x,z)-r*.04,z)
    o.scale.set(r,r*(.39+.22*noise(i,1,7)),r*.78);o.rotation.y=rand(0,6);o.updateMatrix()
    const shade=rand()
    gravel.setMatrixAt(i,o.matrix)
    gravel.setColorAt(i,rgb(shade<.09?'#92897b':shade<.23?'#c3aea3':'#d7d4d0').multiplyScalar(.83+.22*noise(i*2,9,0)))
  }
  parent.add(gravel)
  const rocks=[
  [-7.72,.65,-.45,1.8,.87,1.73],[-6.3,1.48,-1,1.86,1.5,1.57],[-4.5,1.9,-1.19,1.86,1.92,1.55],[-3,1.45,-.76,1.69,1.47,1.46],[-2.15,.85,-1.69,1.03,.96,1.04],
  [-6.6,.52,.78,1.32,.56,1.04],[-4.3,.98,.46,1.53,1.04,1.06],[-2.87,.69,.56,1.05,.78,.85],[-2.25,.39,-.22,.81,.45,.72],
  [1.54,.58,-2.53,.81,.66,1.01],[2.78,1.12,-.86,1.46,1.13,1.48],[4.2,1.62,-1.19,2.1,1.69,1.78],[5.95,1.19,-.7,1.63,1.33,1.42],[7.8,.72,-1,1.36,.79,1.35],
  [3.23,.45,1.08,1.46,.54,1.01],[5.12,.64,.59,1.18,.83,.97],[6.82,.46,.74,.98,.51,.95]]
  rocks.forEach(r=>stone(parent,...r))
  fan(parent,-1.04,1.05,-5.69,2.07,3.41,'#ce193d','#ffe0c8')
  fan(parent,7.36,1.05,-1.23,1.54,2.65,'#ec4f51','#ffa587')
  acro(parent,-7.18,1.65,-1.22,1.62,2.46,'#287d97','#adffe8',20,.094)
  acro(parent,-4.66,3.14,-1.15,1.88,2.24,'#b28bab','#ffecff',26,.108)
  acro(parent,-6.24,2.25,-.13,1.18,1.03,'#a98c53','#feffbc',20)
  acro(parent,-3.02,2.35,-.3,1.17,1.34,'#3b83c6','#a2fffe',19,.083)
  acro(parent,-1.98,1.35,-1.29,.62,1.53,'#418775','#7affc9',10,.074)
  acro(parent,-7.75,1.18,.24,.98,.92,'#60388d','#dfabff',13)
  acro(parent,4.48,2.67,-1.29,2.23,1.99,'#d29866','#fff6cf',33,.087)
  acro(parent,2.32,1.76,-.38,1.1,1.56,'#9055aa','#e6c6ff',18,.076)
  acro(parent,4.16,2.05,.05,1.11,1.03,'#257ca3','#88ffed',19,.087)
  acro(parent,6.45,1.62,-.34,.85,1.37,'#d94f80','#ffb9cf',13,.084)
  acro(parent,1.27,1.08,-2.76,.75,.93,'#3495ab','#b8fff6',16,.062)
  plates(parent,-4.41,1.04,.98,1.57,'#ca6e75','#ffddbf')
  plates(parent,5.67,1.01,.59,1.22,'#6865a5','#bddaff')
  plates(parent,-7.21,1.28,-.35,.87,'#6665bb','#cdb9ff',4)
  plates(parent,3.15,2.35,-.79,.9,'#fe8559','#ffdeae',3)
  for(const [x,y,z,r,c] of [[-6.28,1.22,1,.71,'#91dfdf'],[-2.03,.71,.46,.54,'#ab9eea'],[1.51,.59,-.19,.7,'#e1ba62'],[4.84,.76,1.22,.58,'#77c56c'],[7.68,.74,.04,.65,'#71b993']])
    stone(parent,x,y,z,r,r*.87,r*.84,brainMat,c)
  zoa(parent,-5.58,.65,1.4,.79,'#316992','#62f1d6')
  zoa(parent,-2.62,1.16,.9,.76,'#ebb948','#b7ed76')
  zoa(parent,-1.33,.68,-2.78,.5,'#2baea1','#8cfcbe')
  zoa(parent,6.48,.72,1.06,.87,'#ff9348','#c15b63')
  zoa(parent,2.17,1.29,.21,.56,'#55ba95','#8bffbd')
  for(const r of [
    [-7.55,.88,1.08,1.04,.37,.77],[-1.57,.48,-3.86,.75,.38,.55],[3,.57,1.38,1.42,.39,.91],
    [-6.19,1.99,-.17,1.04,.55,.72],[-2.08,1.25,-1.24,.71,.44,.55],[-3.13,2.13,-.25,1.19,.47,.86],
    [4.23,1.98,-.05,1.13,.37,.66],[6.45,1.54,-.27,.85,.39,.75],[1.47,.94,-2.68,.74,.39,.61],
    [-8.67,.41,-.35,.86,.54,1.21],[8.46,.39,-.24,.79,.53,1.28],[-5.58,.51,1.38,.83,.46,.54],
    [2.14,1.21,.21,.67,.46,.52],[-2.58,1.03,.96,.83,.51,.5],[6.48,.63,1.07,.83,.42,.53],
    [-4.33,.4,1.48,.86,.35,.61],[-1.32,.37,-2.75,.65,.44,.61]
  ])stone(parent,...r)
  for(const [x,y,z,r] of [[-8.62,.65,-.69,.75],[8.47,.66,-.46,.81],[-4.42,.51,1.45,.64],[-6.4,1.79,.57,.53],[2.67,1.87,.07,.45]]){
    zoa(parent,x,y,z,r,'#3f86b2','#89e8da')
  }
  // Two receding shelves, with a central channel between them. The front
  // remains open for grazing and the rear current runs the full 12 units.
  for(const shelf of [
    [-8.10,1.14,-5.43,1.46,1.56,1.54],[-6.57,1.59,-6.27,1.7,1.93,1.49],
    [-4.6,.89,-5.85,1.8,1.23,1.72],[-2.83,.77,-6.1,1.42,.97,1.14],
    [-1.16,.54,-5.61,1.09,.75,.9],[.35,.47,-6.83,1.19,.74,1.36],
    [2.26,1.07,-5.31,1.61,1.43,1.4],[4.92,1.38,-6.3,1.8,1.55,1.67],
    [7.03,1.42,-6.79,1.73,1.86,1.48],[8.49,.79,-4.23,1.23,1.12,1.34]
  ])stone(parent,...shelf)
  acro(parent,-7.07,3.06,-6.04,2.01,2.58,'#477fa4','#afebf9',15,.086)
  plates(parent,-6.09,1.81,-4.69,1.31,'#706c9e','#eeaca3',4)
  acro(parent,-3.15,1.57,-5.69,1.87,2.11,'#327883','#a2d4d7',14,.081)
  acro(parent,2.28,2.25,-5.09,1.68,2.65,'#846289','#edbada',15,.091)
  plates(parent,4.89,2.12,-5.16,1.14,'#547983','#e9d8bc',4)
  fan(parent,6.83,2.86,-6.46,1.77,2.88,'#ad4356','#f3b3aa')
  acro(parent,8.52,1.7,-4.29,1.38,1.71,'#365ca5','#94cfe6',12,.078)
  sandMat.uniforms.depositAO={value:scatterRubble(parent,ground)}
  return parent
}
