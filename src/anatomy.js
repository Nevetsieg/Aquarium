import {T,V,tau,pi,sin,cos,sqrt,abs,max,min,mix,clamp,shader,rgb} from './core.js'
import {Skin} from './rig.js'
export const crust=shader(`
  float grain=noise3(L*154.),f=fbm(L*26.);
  vec3 pore=coating(L*3.4,n,vec2(0.,1.));
  float spec=.19,glow=.057;
  c*=.77+.27*f+.18*grain;
  if(part<.5){
    c=mix(c,c*vec3(.39,.29,.26),.64*smoothstep(.57,.74,f));
    c+=vec3(.28,.26,.21)*smoothstep(.72,.86,grain);
    vec3 shell=materialPatch(L.xy*3.47+L.z*vec2(.57,.74),vec2(0.));
    float scale=dot(shell,vec3(.32,.54,.14));
    float lichen=smoothstep(.42,.72,fbm(L*32.+.39));
    c*=.54+.81*scale+.19*pore;
    c=mix(c,c*vec3(.52,.61,.64),lichen*.72);
    c=mix(c,vec3(.84,.80,.62),.56*smoothstep(.64,.77,f+.16*grain));
    c+=.074*smoothstep(.66,.93,grain)*vec3(.49,.95,.89);
    n=normalize(n+vec3(dFdx(shell.g),dFdy(shell.g),0.)*.47);
    spec=.27;
  }else if(part<1.5){
    c=vec3(.014,.019,.027)+.034*grain;spec=.88;
  }else if(part<2.5){
    c*=.87+.28*pore;glow=.24;
  }else if(part<3.5){
    c*=.71+.38*pore+.14*grain;spec=.075;
  }else if(part<4.5){
    c*=.71+.56*swatch(U*vec2(.73,1.3),vec2(1.,0.));glow=.15;
  }else if(part<5.5){
    vec3 skin=materialPatch(vec2(L.x,L.y+.52*L.z)*2.65,vec2(0.,1.));
    c*=.43+.83*skin+.34*f;
    spec=.086;
  }else if(part<6.5){
    // reticulate moray pigmentation over the head and flanks
    float maze=fbm(L*7.9);
    float spots=noise3(L*32.);
    c=mix(vec3(.112,.09,.062),c,smoothstep(.352,.48,maze));
    c=mix(c,vec3(.106,.09,.052),.87*smoothstep(.62,.741,spots));
    c+=.07*grain;
    vec3 rosettes=materialPatch(vec2(L.x+.26*L.z,L.y+.46*L.z)*1.48+vec2(.015*noise3(L*16.)),vec2(1.,0.));
    c=mix(c,rosettes*.86,.64);
    c*=.88+.23*coating(L*2.6,n,vec2(0.,1.));spec=.22;
    float rim=smoothstep(.22,.88,fin);
    c=mix(c,c*vec3(1.13,1.116,1.09)+vec3(.113,.079,.041),rim);
    c*=1.+.067*rim*sin(U.y*620.-fin*1.36);
    glow+=.082*rim;
  }else if(part<7.5){
    c+=.049*sin(U.x*148.+U.y*7.);spec=.49;
  }else{glow=.0;spec=.06;}
  n=normalize(n+.12*(vec3(grain,f,noise3(L*94.))-.5));
  vec3 col=lit(c,n,spec,glow,lightMask(P));
  if(part>.5&&part<1.5){
    vec3 R=reflect(normalize(P-cameraPosition),n);
    col+=.91*pow(max(0.,dot(R,normalize(vec3(-.2,.7,.5)))),72.);
  }
  gl_FragColor=vec4(col,1.);
`,{},'part=detail.x;fin=part==6.?detail.y:0.;p.z+=fin*fin*.018*sin(t*3.4-uv.y*31.);')
crust.vertexShader='attribute vec3 detail;varying float part,fin; '+crust.vertexShader
crust.fragmentShader='varying float part,fin; '+crust.fragmentShader
export class Anatomy extends Skin {
  oval(j,center,radii,color,kind=0,segments=22,rows=13,warp=null){
    const c=typeof color==='string'?rgb(color):color
    this.surface(segments,rows,(u,v)=>{
      const phi=u*tau,a=(v-.5)*pi
      const p=new V(cos(a)*cos(phi)*radii[0],sin(a)*radii[1],cos(a)*sin(phi)*radii[2])
      let tint=c
      if(warp)tint=warp(p,u,v,c)||c
      return [p.add(center),tint,j,u,v,kind]
    },true,true)
  }
  segment(j,a,b,r1,r2,color,kind=0,steps=6,sides=12,bulge=.18,oval=1){
    const axis=new V().subVectors(b,a).normalize()
    const l=new V().crossVectors(axis,abs(axis.y)>.94?new V(0,0,1):new V(0,1,0)).normalize()
    const m=new V().crossVectors(l,axis)
    const c=typeof color==='string'?rgb(color):color
    this.surface(sides,steps,(u,v)=>{
      const phi=u*tau,r=mix(r1,r2,v)*(1+bulge*sin(v*pi))
      const p=a.clone().lerp(b,v).addScaledVector(l,cos(phi)*r).addScaledVector(m,sin(phi)*r*oval)
      return [p,c,j,u,v,kind]
    },true)
  }
  sweep(curve,joints,radius,c,kind=0,steps=32,sides=12){
    const line=new T.CatmullRomCurve3(curve)
    const frames=line.computeFrenetFrames(steps,false)
    const pts=line.getSpacedPoints(steps)
    this.surface(sides,steps,(u,v,i,j)=>{
      const r=radius(v),phi=tau*u
      const p=pts[j].clone().addScaledVector(frames.normals[j],cos(phi)*r).addScaledVector(frames.binormals[j],sin(phi)*r)
      return [p,typeof c==='function'?c(u,v):rgb(c),joints(v),u,v,kind]
    },true)
  }
}
export const sandColumns=416,sandRows=256
export function sandHeight(scene){
  const pos=scene.getObjectByName('珊瑚砂').geometry.attributes.position
  return (x,z)=>{
    const u=clamp((x+10)*sandColumns/20,0,sandColumns-.00001)
    const v=clamp((3-z)*sandRows/12,0,sandRows-.00001)
    const stride=sandColumns+1,i=u|0,j=v|0,a=u-i,b=v-j,n=i+j*stride
    return a+b<=1?pos.getY(n)*(1-a-b)+pos.getY(n+1)*a+pos.getY(n+stride)*b:
      pos.getY(n+stride+1)*(a+b-1)+pos.getY(n+1)*(1-b)+pos.getY(n+stride)*(1-a)
  }
}
