import {T,V,pre,clamp,tau,sin,cos,max,min} from './core.js'

// All five coral growth forms carry real 3D polyps. Sponges are excluded.
// Each instance is rooted at a calyx, and has two local poses with matching
// topology. The outside of a closing cup rolls in after the tentacles fold.
const forms={
  '鹿角珊瑚':{rays:12,width:.61,length:.99,height:.83,fluff:.097},
  '海扇':{rays:8,width:.53,length:1.52,height:.91,fluff:.12},
  '层状蔷薇珊瑚':{rays:12,width:.53,length:.95,height:.44,fluff:.093},
  '脑珊瑚':{rays:14,width:.58,length:1.1,height:.31,fluff:.071},
  '纽扣珊瑚':{rays:26,width:.85,length:.74,height:.77,fluff:.057}
}
const library=new Map()
function topology(kind,level){
  const key=kind+level
  if(library.has(key))return library.get(key)
  const {rays,width,length,height,fluff}=forms[kind]
  const fan=kind==='海扇',zoa=kind==='纽扣珊瑚'
  const pos=[],bud=[],uv=[],role=[],normal=[],restN=[],tri=[],anchor=[]
  let dx=0,dy=0,dz=0
  const vertex=(x,y,z,bx,by,bz,u,v,t,nx,ny,nz,ax,ay,az)=>{
    pos.push(x,y,z);bud.push(bx,by,bz)
    normal.push(nx,ny,nz);restN.push(ax,ay,az)
    anchor.push(dx,dy,dz)
    uv.push(u,v);role.push(t)
    return role.length-1
  }
  function patch(w,h,sampler){
    const base=role.length
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
      sampler(i/w,j/h,i,j)
      if(!i||!j)continue
      const d=base+j*(w+1)+i,a=d-w-2,b=a+1,c=d-1
      tri.push(a,b,c,c,b,d)
    }
  }
  const buried=zoa?-2.48:-.51
  // open radius, axial offset, closed radius, offset, disc coordinate, normal tilt
  const body=[
    [zoa?.69:.37,buried,zoa?.66:.39,buried,1.26,-.1],
    [.47,-.15,zoa?.53:.42,-.22,1.19,-.06],
    [.51,height*.54,zoa?.55:.47,-.064,1.11,-.26],
    [width*.93,height-.11,zoa?.52:.47,.02,1.03,-.57],
    [width,height,.41,.13,1.,.04],
    [width*.96,height+.064,.32,.195,.92,.78],
    [width*.75,height+.054,.21,.23,.74,1.39],
    [width*.45,height+.016,.13,.245,.44,1.61],
    [width*.22,height+.043,.067,.232,.21,1.63],
    [width*.09,height+.082,.034,.195,.083,1.02],
    [.0001,height+.01,.001,.155,0.,1.26]
  ]
  const profile=level===0?[0,4,10]:level===1?[0,3,5,8,10]:body.map((_,i)=>i)
  const sides=[4,8,zoa?24:14,zoa?48:24][level]
  patch(sides,profile.length-1,(u,v,i,j)=>{
    const row=profile[j],angle=tau*u,x=cos(angle),y=sin(angle)
    const [r,h,rb,hb,q,tilt]=body[row]
    const open=1+.031*sin(5*angle+.9)+.014*cos(11*angle)
    const closed=1+.031*cos(9*angle)+.024*sin(4*angle+v*5)
    const a=clamp((row-2)/4)*1.5
    vertex(r*x*open,r*y*open,h+.029*sin(angle*4)*v,rb*x*closed,rb*y*closed,hb,u,q,0,
      x*cos(tilt),y*cos(tilt),sin(tilt),x*cos(a),y*cos(a),sin(a))
  })
  if(level>0)for(let ray=0;ray<rays;ray++){
    const angle=tau*(ray+.055*sin(ray*4.65))/rays
    // The attachment advances with the disc while the tips are still folded.
    dx=cos(angle)*(width*.92-.308);dy=sin(angle)*(width*.92-.308);dz=height+.023-.16
    const l=length*(1+.135*sin(ray*8.46)+.079*cos(ray*2.39))
    const reach=zoa?.69+.14*sin(2.19*ray):fan?.61:.52+.13*sin(2.14*ray)
    const curl=.2*sin(ray*2.735)
    function filament(f,side=0,fork=0){
      const radial=width*.92+reach*l*(f+.22*sin(f*3.1))
      const tangent=l*curl*f*f+fork
      const z=height+.023+l*((zoa?.52:.83)*f+.096*sin(4*f+ray*.5)*f)
      const x=cos(angle),y=sin(angle)
      const ar=radial*x-tangent*y,br=radial*y+tangent*x
      return {x:ar,y:br,z:z+side}
    }
    function limb(u,v,base=0,dir=0){
      const feather=dir!==0
      const f=feather?base+v*.061:v
      const p=filament(f,feather?.114*v:0,feather?.301*dir*v*(1-.57*base):0)
      const x=cos(angle),y=sin(angle),ang=tau*u
      const edge=feather?fluff*.56*(1-v*.97):fluff*(1-.64*v+.31*Math.exp(-((v-.84)**2)/.012))*(v===1?.06:1)
      const flat=level===1||(feather&&level===2)
      const spread=level===1?fluff*1.44*(1-.97*v):edge
      const along=flat?(u*2-1):cos(ang)
      const up=flat?0:sin(ang)
      const nx=-y*along-.72*x*up,ny=x*along-.72*y*up,nz=.76*up+(v===1?.4:0)
      const bx=x*(.308-.222*f),by=y*(.308-.222*f)
      const rz=.16+.093*sin(f*2.83)-.049*f*f
      vertex(p.x+nx*spread,p.y+ny*spread,p.z+nz*spread,bx+.49*nx*spread,by+.49*ny*spread,
        rz+.38*nz*spread,ray/rays,f,feather?2:1,flat?-x*.53:nx,flat?-y*.53:ny,flat?.88:nz,x,y,.81)
    }
    if(level===1){
      const k=role.length
      limb(0,0);limb(1,0);limb(.5,1)
      tri.push(k,k+1,k+2)
    }else{
      patch(level===2?4:7,level===2?4:8,(u,v)=>limb(u,v))
      if(fan)for(let j=0;j<5;j++)for(const d of [-1,1]){
        const at=.16+j*.156
        if(level===3)patch(3,2,(u,v)=>limb(u,v,at,d))
        else{
          const k=role.length
          limb(0,0,at,d);limb(1,0,at,d);limb(.5,1,at,d)
          tri.push(k,k+1,k+2)
        }
      }
    }
  }
  const g=new T.BufferGeometry()
  for(const [name,data,size] of [['position',pos,3],['bud',bud,3],['attachment',anchor,3],['normal',normal,3],['budNormal',restN,3],['uv',uv,2],['part',role,1]])
    g.setAttribute(name,new T.Float32BufferAttribute(data,size))
  g.setIndex(tri)
  library.set(key,g)
  return g
}

const vertex=`
  ${pre}
  uniform highp sampler3D cage,current;
  uniform vec3 cageMin,cageInv,cageDim;
  attribute vec4 seat,pole,pigment;
  attribute vec3 bud,budNormal,attachment;
  attribute float part;
  varying vec3 info;
  void main(){
    vec3 base=seat.xyz;
    vec3 axis=pole.xyz;
    float seed=pole.w;
    float rad=seat.w;
    vec3 st=((base-cageMin)*cageInv+.5)/cageDim;
    vec4 bent=texture(cage,st);
    vec3 site=base+bent.xyz;
    #if BRAIN
      float relief=brainRidge(base,modelMatrix[3].xyz);
      site+=normalize(base)*.091*(relief-.52);
      rad*=1.09-.59*smoothstep(.43,.88,relief);
    #endif
    vec3 world=site+modelMatrix[3].xyz;
    vec3 flow=(texture(current,world/vec3(20.,9.,12.)+vec3(.5,0.,.75)).xyz*255.-128.)/54.;
    float flutter=dot(base,vec3(3.2,1.3,-1.7))+seed*6.283;
    float cycle=fract(t*(.077+.064*seed)+pigment.w+dot(world,vec3(.22,.073,.15))+.026*sin(t*.96+flutter));
    float extend=smoothstep(.033,.452,cycle)*(1.-smoothstep(.795,.963,cycle));
    float shut=smoothstep(.04,.77,bent.w);
    float open=(.03+.965*extend)*(1.-shut);
    float fanout=smoothstep(.26,.94,open);
    float e=part>0.?fanout:open;
    vec3 local=mix(bud,position,e);
    vec3 norm=normalize(mix(budNormal,normal,e));
    float dye=.93+.14*seed;
    if(part>0.){
      // A propagating bend follows extension. The oral disc stays fixed at its base.
      float bend=uv.y*uv.y*fanout;
      float twitch=sin(uv.x*31.416+t*2.85-uv.y*1.52+flutter);
      local.xy+=bend*.117*vec2(twitch,cos(uv.x*23.6+t*2.36+flutter));
      local.z+=bend*.083*twitch;
      local+=(open-fanout)*attachment;
      dye*=.91+.105*cos(uv.x*49.+seed*5.2);
    }
    #if BUTTON
      // Collapse into the shared tissue around the foot. The column shortens
      // and broadens at the same time that the oral disc rolls in.
      float aboveFoot=smoothstep(-2.44,-.28,local.z);
      local.z-=(.69+.22*seed)*(1.-open)*aboveFoot;
      local.xy*=1.+(.16-.11*open)*aboveFoot;
      local.xy+=vec2(.115*cos(seed*21.3),.15*sin(seed*12.7))*aboveFoot;
      local.z+=.12*seed*aboveFoot;
    #endif
    vec3 tx=normalize(cross(abs(axis.y)<.96?vec3(0.,1.,0.):vec3(0.,0.,1.),axis));
    vec3 ty=cross(axis,tx);
    float a=seed*6.283;
    vec3 u=tx*cos(a)+ty*sin(a);
    mat3 frame=mat3(u,cross(axis,u),axis);
    vec3 tangentFlow=flow-axis*dot(axis,flow);
    vec3 drag=tangentFlow*min(.49,.59/(.38+length(tangentFlow)));
    float freeEnd=max(0.,local.z);
    vec3 p=site+rad*(frame*local+drag*freeEnd*freeEnd*.55*open);
    P=(modelMatrix*vec4(p,1.)).xyz;
    N=normalize(frame*norm);
    C=pigment.rgb*dye;
    U=uv;L=position;info=vec3(open,part,seed);
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }`
const fragment=`
  ${pre}
  varying vec3 info;
  void main(){
    vec3 n=normalize(N);
    vec3 eye=normalize(cameraPosition-P);
    if(dot(n,eye)<0.)n=-n;
    float v=U.y,opened=info.x,limb=info.y,seed=info.z;
    vec3 c=C;
    float glow=.062;
    float shine=.095;
    if(limb<.5){
      float ribs=.5+.5*cos(U.x*113.097+2.6*v+seed*3.1);
      float rim=1.-smoothstep(.056,.136,abs(v-.85));
      float cup=1.-smoothstep(.89,1.12,v);
      c*=.53+.31*cup+.096*ribs;
      #if BUTTON
        vec2 dir=vec2(cos(U.x*6.283),sin(U.x*6.283));
        vec3 disc=reefPatch(vec2(.51,.46)+dir*min(.413,v*.454),vec2(1.));
        vec3 iris=mix(C*(.38+.96*disc.g),disc*vec3(.76,.98,1.),.29);
        iris*=.83+.18*ribs+.11*sin(v*42.+seed*3.);
        iris=mix(iris,vec3(.18,.034,.072),1.-smoothstep(.042,.133,v));
        iris+=vec3(.65,.94,.45)*(.23+.16*seed)*exp(-abs(v-.18)*31.);
        float tissue=fbm(L*vec3(6.,6.,2.8)+seed*15.);
        vec3 column=mix(c,vec3(.19,.109,.195),.25)*(.74+.56*tissue);
        c=mix(column+vec3(.025,.037,.041)*ribs,iris,opened*cup);
        glow=.11+.17*opened;
      #else
        c*=.74+.28*smoothstep(.04,.42,v);
      #endif
      c+=rim*.092*opened;
      c*=.72+.28*opened;
    }else{
      float bulb=smoothstep(.53,1.,v);
      float filament=.5+.5*sin(v*21.+seed*14.);
      #if BUTTON
        c=mix(C*vec3(.77,.91,.86),vec3(.92,1.,.64),.14+.24*bulb+.084*sin(U.x*82.));
        glow=.13;
      #elif FAN
        c=mix(vec3(.94,.39,.33),C,.58+.35*bulb+.07*seed);
        if(limb>1.5)c+=vec3(.084,.142,.124);
        glow=.22;
      #else
        c=mix(C*.96,vec3(.94,.99,1.),.095+.35*bulb);
        glow=.137;
      #endif
      c*=.73+.25*opened+.08*filament;
      glow+=.086*bulb;
      shine=.16;
    }
    c*=.89+.19*noise3(L*21.);
    vec3 col=tissueLight(c,n,shine,glow*.84,lightMask(P),mix(.032,.009,opened),.62);
    col+=.048*c*opened*pow(max(0.,1.-dot(eye,n)),2.);
    gl_FragColor=vec4(col,1.);
  }`

const frac=x=>x-Math.floor(x)
function batchesFor(obj,kind,field){
  const anchors=obj.geometry.calices
  const bundles=new Map(),big=anchors.length>11000
  const mat=new T.ShaderMaterial({
    vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,
    uniforms:{...obj.material.uniforms,current:{value:field}},
    defines:{BUTTON:+(kind==='纽扣珊瑚'),BRAIN:+(kind==='脑珊瑚'),FAN:+(kind==='海扇')}
  })
  // Keep the original zoanthid mesh for its contact occupancy and baked
  // occlusion only. Its live column, mouth and tentacle skirt replace the disc.
  if(kind==='纽扣珊瑚')obj.layers.disable(0)
  for(let i=0;i<anchors.length;i+=10){
    const x=anchors[i],y=anchors[i+1],z=anchors[i+2]
    const key=big?Math.floor(x*1.32+.5)+Math.floor(y*1.22+.5)*32:0
    if(!bundles.has(key))bundles.set(key,{seat:[],pole:[],pigment:[],radius:0})
    const b=bundles.get(key)
    const phase=frac(sin(x*323+y*146+z*28.88+1.91*i)*931.57)
    const seed=frac(sin(x*16.36+y*59.7-z*253.3+i*.231+23.2)*830.73)
    const r=anchors[i+3]*(.93+.15*seed)
    b.seat.push(x,y,z,r)
    b.pole.push(anchors[i+4],anchors[i+5],anchors[i+6],seed)
    b.pigment.push(anchors[i+7],anchors[i+8],anchors[i+9],phase)
    b.radius+=r
  }
  const batches=[]
  for(const b of bundles.values()){
    const n=b.seat.length/4
    const seat=new T.InstancedBufferAttribute(new Float32Array(b.seat),4)
    const pole=new T.InstancedBufferAttribute(new Float32Array(b.pole),4)
    const pigment=new T.InstancedBufferAttribute(new Float32Array(b.pigment),4)
    const bounds=new T.Box3().setFromBufferAttribute(seat).expandByScalar(kind==='海扇'?.42:.26)
    const sphere=bounds.getBoundingSphere(new T.Sphere()),geos=[]
    function geometry(level){
      if(!geos[level]){
        const source=topology(kind,level),g=new T.InstancedBufferGeometry()
        g.setIndex(source.index)
        for(const [name,attr] of Object.entries(source.attributes))g.setAttribute(name,attr)
        g.setAttribute('seat',seat);g.setAttribute('pole',pole);g.setAttribute('pigment',pigment)
        g.boundingSphere=sphere;g.boundingBox=bounds;g.instanceCount=n
        geos[level]=g
      }
      return geos[level]
    }
    const o=new T.Mesh(geometry(0),mat)
    o.name=kind+' · 珊瑚虫';obj.add(o)
    const center=sphere.center.clone().add(obj.position)
    batches.push({o,center,bounds:bounds.clone().translate(obj.position),kind,n,r:b.radius/n,geometry,level:0})
  }
  return batches
}
export function coralPolyps(soft,water){
  const volume=water.currentTexture()
  const field=new T.Data3DTexture(volume.pixels,volume.nx,volume.ny,volume.nz)
  field.format=T.RGBAFormat;field.type=T.UnsignedByteType
  field.magFilter=field.minFilter=T.LinearFilter;field.needsUpdate=true
  const batches=[],counts={},tmp=new V()
  let total=0
  for(const col of soft.colonies){
    const obj=col.obj,kind=obj.name
    if(!forms[kind])continue
    const count=obj.geometry.calices.length/10
    total+=count;counts[kind]=(counts[kind]||0)+count
    batches.push(...batchesFor(obj,kind,field))
  }
  function update(){
    volume.update();field.needsUpdate=true
  }
  const frustum=new T.Frustum(),vp=new T.Matrix4()
  function prepare(camera,scale){
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for(const b of batches){
      const distance=max(.3,-tmp.copy(b.center).applyMatrix4(camera.matrixWorldInverse).z)
      const px=frustum.intersectsBox(b.bounds)?scale*b.r/distance:0
      // Fractional-pixel polyps keep their moving cup. In macro view each
      // filament has a curved, tapering tube and the fan has paired pinnules.
      const level=px>(b.level===3?11:13)?3:px>(b.level>=2?4.7:5.5)?2:px>(b.level>=1?1.64:1.93)?1:0
      if(level!==b.level){
        b.level=level;b.o.geometry=b.geometry(level)
      }
    }
  }
  return {counts,total,batches,update,prepare,field}
}
