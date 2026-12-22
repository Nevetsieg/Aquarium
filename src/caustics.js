import {T,uni} from './core.js'

// Both the visible surface and the refracting mesh use the height field driven
// by the tank's velocity solver. Shorter capillary ripples fill the grid spacing.
export const seaState=`
uniform highp sampler2D heights;
// Deep-water dispersion for the short ripples. Use one display clock
// for all harmonics so small wavelets travel more slowly than long swells.
float phaseSpeed(vec2 k){return .411*sqrt(61.3125*length(k));}
float waterHeight(vec2 p){
  vec2 grid=clamp((p*vec2(1.,-1.)+vec2(10.,3.))*6.,vec2(0.),vec2(120.,72.));
  ivec2 ij=ivec2(min(floor(grid),vec2(119.,71.)));
  vec2 f=grid-vec2(ij);
  float lower=mix(texelFetch(heights,ij,0).r,texelFetch(heights,ij+ivec2(1,0),0).r,f.x);
  float upper=mix(texelFetch(heights,ij+ivec2(0,1),0).r,texelFetch(heights,ij+ivec2(1,1),0).r,f.x);
  float field=.14*tanh(mix(lower,upper,f.y)/.14);
  vec2 k0=vec2(1.09,-.87),k1=vec2(1.64,-2.26),k2=vec2(4.5,0.);
  vec2 k3=vec2(2.56,3.05),k4=vec2(-1.82,4.73),k5=vec2(6.6,-4.04);
  float ripples=sin(dot(p,k0)+t*phaseSpeed(k0))
    +.51*cos(dot(p,k1)-t*phaseSpeed(k1))
    +.218*sin(dot(p,k2)+t*phaseSpeed(k2)+.68*sin(p.y*1.23-t))
    +.34*cos(dot(p,k3)+t*phaseSpeed(k3)+.79*sin(1.24*p.x-.72*t))
    +.21*sin(dot(p,k4)+t*phaseSpeed(k4)+.53*cos(p.x*2.3+t))
    +.093*cos(dot(p,k5)-t*phaseSpeed(k5));
  return field+(.007+.026*surge)*ripples;
}
vec3 surfaceNormal(vec2 p){
  const vec2 e=vec2(.058,0.);
  return normalize(vec3(waterHeight(p-e)-waterHeight(p+e),2.*e.x,waterHeight(p-e.yx)-waterHeight(p+e.yx)));
}
`

// A parallel sheet of incident rays is refracted by the air/water interface.
// Accumulate projected flux at three heights into RGB. Folds add light from
// all contributing facets, rather than clipping the bright intersections.
export function caustics(renderer,waves){
  const w=1536,h=1024
  const scene=new T.Scene(),camera=new T.Camera()
  const rt=new T.WebGLRenderTarget(w,h,{depthBuffer:false,samples:2})
  rt.texture.name='焦散 · 三层折射照度'
  rt.texture.generateMipmaps=true
  rt.texture.minFilter=T.LinearMipmapLinearFilter
  uni.rippleMap.value=rt.texture
  const plane=new T.PlaneGeometry(2,2,408,272)
  const geo=new T.InstancedBufferGeometry()
  geo.index=plane.index
  geo.setAttribute('position',plane.attributes.position)
  geo.setAttribute('uv',plane.attributes.uv)
  geo.setAttribute('layer',new T.InstancedBufferAttribute(new Float32Array([0,1,2]),1))
  geo.instanceCount=3
  const mat=new T.ShaderMaterial({
    uniforms:{t:uni.t,surge:uni.surge,heights:{value:waves.texture},area:{value:w*h}},
    depthTest:false,depthWrite:false,transparent:true,side:T.DoubleSide,
    forceSinglePass:true,blending:T.AdditiveBlending,
    vertexShader:`
      attribute float layer;
      uniform float t,surge;
      varying vec2 sourceUV;
      varying vec3 channel;
      ${seaState}
      void main(){
        const vec2 extent=vec2(24.,16.);
        vec2 origin=uv*extent-vec2(13.5,9.75);
        vec3 n=surfaceNormal(origin);
        const float eta=1./1.334;
        const vec2 direction=vec2(.32,-.26);
        vec2 slope=normalize(vec3(direction,1.)).xy/eta;
        vec3 sun=vec3(slope.x,-sqrt(1.-dot(slope,slope)),slope.y);
        vec3 ray=refract(sun,n,eta);
        channel=layer<.5?vec3(1.,0.,0.):layer<1.5?vec3(0.,1.,0.):vec3(0.,0.,1.);
        float depth=dot(channel,vec3(8.55,5.35,2.4));
        vec2 target=uv+(ray.xz/max(-ray.y,.25)-direction)*depth/extent;
        sourceUV=uv;
        gl_Position=vec4(target*2.-1.,0.,1.);
      }
    `,
    fragmentShader:`
      varying vec2 sourceUV;
      varying vec3 channel;
      uniform float area;
      void main(){
        vec2 a=dFdx(sourceUV),b=dFdy(sourceUV);
        float flux=abs(a.x*b.y-a.y*b.x)*area;
        gl_FragColor=vec4(channel*min(1.,flux*.125),1.);
      }
    `})
  const grid=new T.Mesh(geo,mat)
  grid.frustumCulled=false;scene.add(grid)
  const clear=new T.Color()
  let prevTime=-1,prevPower=-1
  function update(){
    if(prevTime===uni.t.value&&prevPower===uni.surge.value)return
    prevTime=uni.t.value;prevPower=uni.surge.value
    const target=renderer.getRenderTarget(),alpha=renderer.getClearAlpha()
    renderer.getClearColor(clear)
    renderer.setClearColor(0,0)
    renderer.setRenderTarget(rt);renderer.render(scene,camera)
    renderer.setRenderTarget(target);renderer.setClearColor(clear,alpha)
  }
  return {update,rt}
}
