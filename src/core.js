import * as T from 'three'
export {T}
export const V=T.Vector3, pi=Math.PI, tau=2*pi, {sin,cos,sqrt,abs,min,max,pow,exp,atan2}=Math
let seed=217981
export function rand(a=0,b=1){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return a+(b-a)*seed/4294967296}
export const clamp=(a,b=0,c=1)=>max(b,min(c,a)), mix=(a,b,t)=>a+(b-a)*t
export function rgb(s){return new T.Color(s).convertLinearToSRGB()}
export function mesh(parent,g,m,name,x=0,y=0,z=0){
  const o=new T.Mesh(g,m);o.name=name;o.position.set(x,y,z);parent.add(o);return o
}
export function group(parent,name,x=0,y=0,z=0){
  const o=new T.Group();o.name=name;o.position.set(x,y,z);parent.add(o);return o
}
// Parametric patches. All geometry is stored locally to its colony or animal.
export class Shape {
  p=[];c=[];uv=[];idx=[];smooth=[];calices=[];surfaces=[]
  patch(w,h,fun,wrap=false,flip=false){
    const start=this.p.length/3
    if(!this.patches)this.surfaces.push(start,w,h,flip?1:0)
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
      const u=i/w,v=j/h
      let [p,c,x=u,y=v]=fun(u,v,i,j)
      this.p.push(p.x,p.y,p.z);this.c.push(c.r,c.g,c.b);this.uv.push(x,y)
      const n=start+i+j*(w+1)
      if(!i&&wrap)this.smooth.push(n,n+w)
      if(i&&j){const a=n-w-2,b=n-w-1,d=n-1
        if(flip)this.idx.push(a,d,b,d,n,b);else this.idx.push(a,b,d,d,b,n)
      }
    }
    return this
  }
  // Anchors live in the same local coordinates as the skeleton of the coral.
  // Position, calyx radius, normal and colour remain independent for every polyp.
  polyp(p,axis,r,c){
    this.calices.push(p.x,p.y,p.z,r,axis.x,axis.y,axis.z,c.r,c.g,c.b)
  }
  geo(){
    const g=new T.BufferGeometry()
    if(this.surfaces.length)g.surfaces=new Uint32Array(this.surfaces)
    if(this.calices.length)g.calices=new Float32Array(this.calices)
    for(const [name,arr,size] of [['position',this.p,3],['color',this.c,3],['uv',this.uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(arr,size))
    g.setIndex(this.idx);g.computeVertexNormals()
    const n=g.attributes.normal,a=new V(),b=new V()
    for(let i=0;i<this.smooth.length;i+=2){
      const l=this.smooth[i],r=this.smooth[i+1]
      a.fromBufferAttribute(n,l).add(b.fromBufferAttribute(n,r)).normalize()
      n.setXYZ(l,a.x,a.y,a.z);n.setXYZ(r,a.x,a.y,a.z)
    }
    return g
  }
}
const size=64, data=new Uint8Array(size**3)
for(let i=0;i<data.length;i++)data[i]=rand(0,256)
const tex=new T.Data3DTexture(data,size,size,size)
tex.format=T.RedFormat; tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping
tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true
export function noise(x,y,z){
  const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z)
  x-=a;y-=b;z-=c
  const i=a&63,j=(a+1)&63,k=(b&63)*64,l=((b+1)&63)*64,m=(c&63)*4096,n=((c+1)&63)*4096
  return mix(mix(mix(data[i+k+m],data[j+k+m],x),mix(data[i+l+m],data[j+l+m],x),y),
    mix(mix(data[i+k+n],data[j+k+n],x),mix(data[i+l+n],data[j+l+n],x),y),z)/255
}
const photos=typeof __MARINE__==='undefined'?{}:__MARINE__
function albedo(which){
  if(typeof document==='undefined')return null
  const map=new T.TextureLoader().load(photos[which])
  if(which==='albedo'||which==='normal'){
    map.wrapS=map.wrapT=T.RepeatWrapping
    map.anisotropy=8
    map.name=which==='normal'?'文石砂法线 4096':'文石砂底色 4096'
    return map
  }
  map.flipY=false;map.anisotropy=which==='fish'||which==='shoal'?4:2
  return map
}
export const uni={sandAlbedo:{value:albedo('albedo')},sandNormal:{value:albedo('normal')},reefAtlas:{value:albedo('reef')},benthic:{value:albedo('benthic')},marine:{value:albedo('marine')},fishA:{value:albedo('fish')},fishB:{value:albedo('shoal')},t:{value:0},vol:{value:tex},rippleMap:{value:null},liveMap:{value:null},sunMap:{value:null},sunMat:{value:new T.Matrix4()},night:{value:0},surge:{value:1}}
export const pre=`
uniform float t,night,surge;
uniform highp sampler3D vol;
uniform sampler2D rippleMap,sunMap,liveMap,marine,fishA,fishB,benthic,reefAtlas;
vec3 swatch(vec2 st,vec2 cell){
  vec2 q=1.-abs(mod(st,2.)-1.);
  return texture2D(marine,cell*.5+.009+.482*q).rgb;
}
vec3 materialPatch(vec2 st,vec2 cell){
  vec2 q=1.-abs(mod(st,2.)-1.);
  return texture2D(benthic,cell*.5+.009+.482*q).rgb;
}
vec3 reefPatch(vec2 st,vec2 cell){
  vec2 q=1.-abs(mod(st,2.)-1.);
  return texture2D(reefAtlas,cell*.5+.011+.478*q).rgb;
}
vec2 mazeUV(vec3 l,vec3 p){
  vec3 dir=normalize(l);
  return dir.xy*.64/(1.+.27*dir.z)+.49+vec2(.185,-.09)*p.x;
}
float ridgeAt(vec2 st){
  vec2 q=1.-abs(mod(st,2.)-1.);
  // Use the fold, not the individual septa, to displace the skeleton.
  // High frequencies remain in the surface shading at macro distances.
  float v=textureLod(reefAtlas,vec2(.011,.511)+.478*q,2.52).g;
  return smoothstep(.162,.77,v);
}
float brainRidge(vec3 l,vec3 center){return ridgeAt(mazeUV(l,center));}
vec3 coating(vec3 pos,vec3 norm,vec2 tile){
  vec3 weight=pow(abs(norm),vec3(3.));
  weight/=max(.001,weight.x+weight.y+weight.z);
  return swatch(pos.xy,tile)*weight.z+swatch(pos.zy,tile)*weight.x+swatch(pos.xz,tile)*weight.y;
}
uniform mat4 sunMat;
varying vec3 P,N,C,L;
varying vec2 U;
float noise3(vec3 p){return texture(vol,(p+.5)/64.).r;}
float fbm(vec3 p){return noise3(p)*.55+noise3(p*2.08)*.26+noise3(p*4.2)*.13+noise3(p*8.4)*.06;}
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
// Coordinates are in the plane of the incident rays. Filtering across a
// fraction of a light texel softens subpixel folds without losing the web.
float caustic(vec2 p){
  vec2 q=(p+vec2(13.5,9.75))/vec2(24.,16.);
  const vec2 e=vec2(.55/1536.,.55/1024.);
  vec3 radiance=(texture2D(rippleMap,q+e).rgb+texture2D(rippleMap,q-e).rgb
    +texture2D(rippleMap,q+vec2(e.x,-e.y)).rgb+texture2D(rippleMap,q+vec2(-e.x,e.y)).rgb)*2.;
  float flux=mix(mix(radiance.r,radiance.g,smoothstep(.45,3.65,P.y)),radiance.b,smoothstep(3.65,6.6,P.y));
  return .086*flux+.49*smoothstep(1.02,2.7,flux)+.59*smoothstep(2.7,6.,flux);
}
float lightMask(vec3 p){
  vec3 q=(sunMat*vec4(p,1.)).xyz*.5+.5;
  float s=0.;
  for(int i=0;i<9;i++){
    vec2 d=vec2(float(i%3)-1.,float(i/3)-1.);
    float h=q.z-texture2D(sunMap,q.xy+d*.00058).r;
    s+=smoothstep(.0012,.0038,h);
  }
  float movable=0.;
  for(int j=0;j<4;j++){
    vec2 offset=(vec2(float(j%2),float(j/2))-.5)*.0046;
    float h=q.z-texture2D(liveMap,q.xy+offset).r;
    movable+=smoothstep(.004,.012,h);
  }
  return (1.-s/9.)*(1.-.145*movable);
}
vec3 fog(vec3 col){
  float f=1.-exp(-max(0.,3.-P.z)*.049);
  return mix(col,vec3(.006,.202,.356)*(.48+.09*P.y)*(1.-.75*night),f);
}
vec3 lit(vec3 c,vec3 n,float gloss,float glow,float shadow){
  vec3 e=normalize(cameraPosition-P);
  vec3 l=normalize(vec3(-.32,1.,.26));
  float d=max(0.,dot(n,l)*.76+.24);
  float spec=pow(max(0.,dot(normalize(e+l),n)),32.);
  float rim=pow(1.-abs(dot(e,n)),3.);
  vec3 a=c*(vec3(.191,.237,.369)+vec3(.105,.123,.155)*n.y);
  float pool=.955+.169*cos(.86*P.x+3.)+.083*cos(P.x*2.7+P.z);
  float ca=caustic(P.xz+(8.985-P.y)*vec2(-.32,.26));
  vec3 sun=vec3(1.,1.04,1.12)*(.979+1.07*ca)*(.185+.815*shadow)*pool;
  vec3 color=a+sun*(c*d*.85+gloss*spec)+glow*c+vec3(.4,.8,1.)*rim*(.12+gloss*.35)*(.6+.4*n.y);
  vec3 bright=max(vec3(0.),color-.76);
  color=min(color,vec3(.76))+bright/(1.+bright*2.15);
  // No key light, caustic projection or direct specular lobe when switched off.
  float value=dot(c,vec3(.29,.55,.16));
  vec3 dark=(c*.48+vec3(value)*.52)*vec3(.074,.18,.38)*(.84+.21*n.y)
    +vec3(.014,.071,.128)*rim*.59+vec3(.09,.26,.45)*glow*c;
  return fog(mix(color,dark,night));
}
// Real-time approximation for soft marine tissue. Local chord length and
// wavelength-dependent extinction control transmitted and scattered light.
vec3 tissueLight(vec3 albedo,vec3 n,float gloss,float glow,float shadow,float diameter,float amount){
  vec3 skin=lit(albedo,n,gloss,glow,shadow);
  vec3 Ls=normalize(vec3(-.32,1.,.26)),eye=normalize(cameraPosition-P);
  float mu=dot(n,Ls);
  float chord=diameter*(.21+.53*abs(mu)+.26*abs(dot(n,eye)));
  vec3 sigma=vec3(19.,34.,43.)*mix(vec3(1.15),vec3(.62),albedo);
  vec3 trans=exp(-chord*sigma);
  float forward=pow(max(0.,dot(eye,-Ls)),3.);
  float wrap=smoothstep(-.77,.5,mu)*(1.-smoothstep(-.04,.96,mu));
  float back=smoothstep(.04,.87,-mu)*(.48+.64*forward);
  float energy=(.21+.79*shadow)*(1.-night)*exp(-max(0.,3.-P.z)*.049);
  vec3 scattering=sqrt(max(vec3(.006),albedo))*(.29*wrap+.51*back)*trans;
  return skin+energy*amount*scattering*(1.-.78*skin);
}
`
export function shader(body,opts={},deform='',uniforms={}){
  return new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...uni,...uniforms},
    vertexShader:`attribute vec3 color;
    #include <skinning_pars_vertex>
    ${pre}
    void main(){
      L=position;U=uv;C=color;
      vec3 p=position;vec3 n=normal;
      ${deform}
      #ifdef USE_SKINNING
        // All generated vertices have at most two nonzero joint weights.
        mat4 pose=getBoneMatrix(skinIndex.x)*skinWeight.x+getBoneMatrix(skinIndex.y)*skinWeight.y;
        pose=bindMatrixInverse*pose*bindMatrix;
        p=(pose*vec4(p,1.)).xyz;n=mat3(pose)*n;
      #endif
      P=(modelMatrix*vec4(p,1.)).xyz;
      N=normalize(vec3(vec4(normalMatrix*n,0.)*viewMatrix));
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`,
    fragmentShader:`${pre}
    void main(){
      vec3 n=normalize(N);if(!gl_FrontFacing)n=-n;
      vec3 c=C;
      ${body}
    }`,...opts})
}
