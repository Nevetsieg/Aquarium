import {T,V,shader,rgb,tau,pi,sin,cos,clamp} from '../core.js'
import {Skin,blend} from '../rig.js'

// Canal trees grow outward on the inner surface. One shared texture in
// material coordinates keeps every fork attached as the bell contracts.
let canals=null
function makeCanals(){
  if(canals||typeof document==='undefined')return canals
  const canvas=document.createElement('canvas'),W=2048,H=768
  canvas.width=W;canvas.height=H
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='black';ctx.fillRect(0,0,W,H)
  ctx.lineJoin=ctx.lineCap='round'
  let seed=91017
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  function branch(x,y,dx,end,width,depth){
    const path=new Path2D()
    path.moveTo(x,y)
    const freq=.041+.025*rand(),phase=tau*rand(),bias=dx
    while(y<end){
      const step=Math.min(6,end-y)
      dx=.78*dx+.22*bias+(rand()-.5)*.41
      x+=step*(dx+.17*sin(freq*y+phase))
      y+=step
      path.lineTo(x,y)
      if(rand()<.21){
        ctx.fillStyle='rgba(255,255,255,.69)';ctx.beginPath()
        ctx.arc(x+rand()*5-2.5,y,rand()*1.7+.35,0,tau);ctx.fill()
      }
    }
    for(const [w,opacity] of [[4,.065],[1.92,.17],[1,.69],[.45,.84]]){
      ctx.strokeStyle='rgba(255,255,255,'+opacity+')'
      ctx.lineWidth=w*width;ctx.stroke(path)
    }
    if(!depth)return
    for(const sign of [-1,1]){
      const next=depth===1?H:end+(H-end)*(.31+rand()*.28)
      branch(x,y,dx*.14+sign*(.134+.18*rand())*depth*.57,next,width*(.58+.18*rand()),depth-1)
    }
  }
  for(const shift of [-W,0,W]){
    seed=91017
    for(let i=0;i<8;i++){
      const x=shift+(i+.5)*W/8
      branch(x,H*.17,0,H*(.35+.15*rand()),6+rand()*4,3)
      branch(x-W/16,H*.31,0,H*(.56+.16*rand()),2.8+rand(),2)
    }
  }
  const tex=canals=new T.CanvasTexture(canvas)
  tex.flipY=false;tex.wrapS=T.RepeatWrapping;tex.anisotropy=4
  return tex
}

function jellyMaterial(body,options={},uniforms={}){
  const mat=shader(`
    vec3 eye=normalize(cameraPosition-P);
    float edge=pow(1.-abs(dot(eye,n)),1.64);
    float depth=exp(-.066*max(0.,2.8-P.z));
    float pool=caustic(P.xz+(8.985-P.y)*vec2(-.32,.26));
    float scatter=(.99+.23*pool+.11*n.y)*(1.-.68*night);
    float mottling=noise3(L*10.4);
    vec3 ice=vec3(.69,.91,1.);
    vec3 glow=vec3(.13,.5,1.);
    vec3 azure=vec3(.028,.192,.69);
    ${body}
  `,{transparent:true,depthWrite:true,side:T.FrontSide,...options},'',uniforms)
  return mat
}

function domeMaterial(inside){
  const m=jellyMaterial(`
    float v=U.y,a=U.x*6.2831853;
    float rim=smoothstep(.935,1.,v);
    float rays=sin(a*16.+.84*sin(7.*v+a*3.));
    float net=texture2D(vessels,U+vec2(.0046,.005)*(mottling-.5)).r;
    net*=smoothstep(.2,.37,v)*(1.-.44*smoothstep(.49,1.,v));
    float dots=smoothstep(.73,.88,noise3(L*81.))*smoothstep(.32,.68,mottling);
    float muscle=pow(.5+.5*cos(a*80.+1.8*rays),5.)*smoothstep(.72,.93,v);
    float ring=exp(-abs(v-.966)*133.);
    float ribs=pow(.5+.5*cos(a*16.+.16*sin(v*10.+a*5.)),12.)*smoothstep(.49,.8,v);
    float spec=pow(max(0.,dot(n,normalize(vec3(-.42,.84,.19)+eye))),25.);
    float shine=pow(max(0.,dot(n,normalize(vec3(.48,.73,-.62)+eye))),74.);
    float lens=.4+.53*noise3(L*3.9)+.14*rays+.09*noise3(L*23.);
    float shineLine=smoothstep(.83,.988,edge);
    float light=dot(n,normalize(vec3(-.4,.91,.26)));
    float gleam=(.24+max(0.,light)*.53)*lens;
    vec3 col=mix(azure,glow,clamp(.15+gleam+.4*edge,0.,1.));
    col+=ice*(1.14*net+.42*dots+.35*ring+.21*ribs+.107*muscle);
    col+=ice*(.58*spec+.99*shine+.34*edge+.64*shineLine)*(.61+.62*lens);
    float opacity=.29+.49*edge+.25*spec+.5*net+.18*rim+.27*ring+.16*ribs+.24*gleam+.42*dots;
    #ifdef INSIDE
      opacity*=.77;
      col*=vec3(.78,.89,1.);
    #endif
    col+=vec3(.04,.053,.085)*lens+vec3(.022,.14,.32)*edge;
    col*=mix(scatter,1.-.32*night,.49+.23*net);
    col*=depth;
    gl_FragColor=vec4(col,clamp(opacity,.16,.96));
  `,{side:inside?T.BackSide:T.FrontSide,depthWrite:!inside,defines:inside?{INSIDE:1}:{}},{vessels:{value:makeCanals()}})
  m.fragmentShader='uniform sampler2D vessels;\n'+m.fragmentShader
  return m
}

export function robe(oral){
  return jellyMaterial(`
    float u=U.x,v=U.y;
    float light=max(0.,dot(n,normalize(vec3(-.48,.76,.53))));
    float pearl=pow(.5+.5*cos(u*18.85+1.6*v),4.);
    float grit=noise3(L*52.);
    float alpha=.43+.19*edge+.12*pearl+.19*light;
    vec3 col=mix(azure,glow,.46+.51*light+.28*edge);
    #ifdef ORAL
      float lace=smoothstep(.57,.98,abs(cos(u*6.283)));
      float fleck=smoothstep(.55,.88,grit)*(.16+.84*lace);
      col+=ice*(.17+.21*light+.24*lace*edge+.69*fleck+.22*lace);
      col*=.79+.31*mottling+.07*pearl;
      alpha*=.55+.29*lace+.22*grit;
      alpha+=.16*fleck;
    #else
      float sheen=pow(max(0.,dot(n,normalize(vec3(-.69,.2,.77)+eye))),10.);
      col+=ice*(.082+.16*light+.14*pearl+.24*edge+.26*sheen+.23*smoothstep(.8,.96,grit));
      col*=.9+.16*grit;
      alpha*=.78+.21*mottling+.14*c.r;
    #endif
    float base=1.-smoothstep(.0,.32,v);
    col+=.13*ice*base;
    alpha*=(1.-smoothstep(.79,1.015,v))*(.85+.23*c.r);
    if(alpha<.021)discard;
    gl_FragColor=vec4(col*depth*mix(scatter,1.-.29*night,.64),alpha);
  `,{defines:oral?{ORAL:1}:{}})
}

const lobes=jellyMaterial(`
  float light=abs(dot(n,normalize(vec3(-.46,.86,.27))));
  float folds=.5+.5*sin(93.*U.y+5.*mottling);
  float beads=smoothstep(.56,.95,noise3(L*37.));
  float alpha=.26+.33*edge+.19*light+.13*folds;
  vec3 flesh=mix(glow,ice,.13+.37*light+.19*edge+.31*beads+.21*folds);
  gl_FragColor=vec4(flesh*depth*mix(scatter,1.-.56*night,.39),alpha*c.r);
`,{depthWrite:false,side:T.DoubleSide})

const rings=21
function contour(a,v){
  const fold=cos(16*a+.11*sin(5*a))
  const r=sin(1.71*v)*(1-.063*v**11+.009*fold*v**3+.018*v**7*cos(8*a)+.008*sin(3*a)*v)
  const y=.8*cos(1.71*v)-.244*v*v-.087*v**9+
    (.053*fold+.016*cos(32*a)+.032*sin(3*a))*v**6
  return new V(r*cos(a),y,r*sin(a))
}
export function attach(rig,shape,mat,name,order){
  const o=rig.attach(shape,mat,name)
  // The gel transmits the key light. An opaque shadow would look like a rock.
  o.layers.disable(1)
  o.renderOrder=order
  return o
}
export function bell(rig,phase){
  const shell=new Skin(),tissue=new Skin()
  const first=rig.bones.length
  for(let i=0;i<rings;i++)rig.joint('伞部环肌'+i,new V())
  shell.surface(224,80,(u,v)=>{
    const a=tau*u
    return [contour(a,v),rgb('#ffffff'),blend(first,rings,v)]
  },true)
  // Recurved edge and inner subumbrella cup.
  shell.surface(224,20,(u,v)=>{
    const a=tau*u,t=1-.326*v
    const p=contour(a,t)
    const inset=1-.13*Math.sin(.5*pi*v)
    p.x*=inset;p.z*=inset;p.y-=.107*v
    return [p,rgb('#ffffff'),blend(first,rings,t),u,t]
  },true)
  // Four folded pouches arranged radially under the transparent dome.
  for(let arm=0;arm<4;arm++){
    const a=arm*pi*.5+phase*.14
    tissue.surface(18,76,(u,v)=>{
      const phi=u*tau,b=(v-.5)*5.31
      const w=(.052+.019*cos(22*b+.63*sin(b*5)))*(.23+.77*sin(pi*v)**.36)
      const x=.265+(.178+w*cos(phi))*cos(b),z=(.183+w*cos(phi))*sin(b)
      const y=.416-.39*(x*x+z*z)+w*sin(phi)+.023*sin(14*b+.14*arm)
      return [new V(cos(a)*x-sin(a)*z,y,sin(a)*x+cos(a)*z),rgb('#ffffff'),blend(first,rings,.31+.34*x)]
    },true)
  }
  tissue.surface(68,24,(u,v)=>{
    const a=u*tau,b=pi*v
    const r=(.207+.035*cos(a*4))*sin(b)
    return [new V(cos(a)*r,.14+.286*cos(b),sin(a)*r),rgb('#9abbff'),blend(first,rings,.53+.26*v)]
  },true)
  function build(){
    const front=attach(rig,shell,domeMaterial(false),'水母外伞膜',6)
    const back=new T.SkinnedMesh(front.geometry,domeMaterial(true))
    back.name='水母内伞膜';back.boundingSphere=front.boundingSphere
    back.renderOrder=1;rig.root.add(back);back.bind(rig.skeleton,front.bindMatrix)
    const organs=attach(rig,tissue,lobes,'水母胃腔与生殖腺',3)
    const surface=shell.distances(front),viscera=tissue.distances(organs)
    return px=>{surface(px);back.geometry=front.geometry;viscera(px)}
  }
  // The contraction wave reaches the skirt after it lifts the crown.
  function pulse(t){
    const p=(t%1+1)%1
    if(p>.88)return 0
    const u=p<.295?p/.295:1-(p-.295)/.585
    return u*u*(3-2*u)
  }
  function flex(t){
    for(let i=0;i<rings;i++){
      const v=i/(rings-1),b=rig.bones[first+i],s=pulse(t-.093*v)
      const radius=1-s*(.07+.213*v*v)+.043*v**5*(pulse(t-.04)-pulse(t-.21))
      b.scale.set(radius,1+.116*s,radius)
      b.position.set(0,.089*s*(1-2*v)+.038*v**4*sin(t*tau-.47),0)
    }
  }
  function anchor(a,oral){
    return oral?new V(.128*cos(a),.16,.128*sin(a)):contour(a,1)
  }
  return {build,flex,pulse,anchor,edge:rig.bones[first+rings-1],throat:rig.bones[first+13]}
}
