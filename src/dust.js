import {T,V,clamp,uni} from './core.js'

// A pool of tiny plankton in the view volume. Their coordinates stay in
// tank space while the lens moves. Only particles beyond the padded frame
// wrap to the opposite edge. The front layer is denser to keep macro shots
// of animals on the front glass populated.
export function marineSnow(scene,water,lens){
  const count=17800,xyz=new Float32Array(count*3),shape=new Float32Array(count*2)
  let seed=547381
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  for(let i=0;i<count;i++){
    xyz[3*i]=rand()*20-10;xyz[3*i+1]=rand()*9
    xyz[3*i+2]=2.992-rand()*(i%3===0?1.84:11.92)
    shape[2*i]=.16+1.24*rand()**3.8+(i%91===0?1.47:0)
    shape[2*i+1]=rand()*6.283
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage))
  geo.setAttribute('grain',new T.BufferAttribute(shape,2))
  const mat=new T.ShaderMaterial({
    uniforms:{night:uni.night,t:uni.t,focal:lens.focal,aperture:lens.aperture,intensity:{value:0},pixels:{value:1}},
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
    uniform float t,focal,aperture,pixels,intensity,night;
    attribute vec2 grain;
    varying float opacity,hue,soft;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*p;
      float k=grain.x,seed=grain.y;
      float px=pixels/(-p.z);
      float coc=min(7.5,abs(1./focal+1./p.z)*aperture*pixels*.0053);
      float point=clamp(.0037*k*px,.99,4.2+1.99*k);
      gl_PointSize=point+coc;
      float light=.61+.24*sin(seed*1.52+position.y*1.97+t*.82)+.15*cos(t*1.02+seed);
      float area=point/gl_PointSize;
      soft=coc/(point+coc);
      hue=.5+.5*sin(seed);
      float keep=1.-smoothstep(9.92,10.,abs(position.x));
      keep*=smoothstep(.06,.17,position.y)*(1.-smoothstep(8.86,8.98,position.y));
      opacity=(.21+.231*sqrt(k))*light*sqrt(area)*keep*intensity*(1.-night*.77);
    }`,
    fragmentShader:`
    varying float opacity,hue,soft;
    void main(){
      vec2 uv=gl_PointCoord*2.-1.;
      float r=dot(uv,uv);
      if(r>1.) discard;
      float falloff=mix(exp(-3.1*r),.65*(1.-smoothstep(.23,1.,r)),soft);
      gl_FragColor=vec4(mix(vec3(.51,.83,1.),vec3(.98,.95,.77),hue),opacity*falloff);
    }`
  })
  const o=new T.Points(geo,mat)
  o.name='微距浮尘';o.visible=false;o.frustumCulled=false;scene.add(o)
  const p=new V(),v=new V()
  let elapsed=0,previous=0
  function move(dt){
    if(!o.visible)return
    elapsed+=dt
    if(elapsed<1/30-1e-8)return
    for(let i=0;i<count;i++){
      const n=i*3
      p.fromArray(xyz,n)
      water.sample(p,v,1)
      p.addScaledVector(v,.84*elapsed)
      p.y+=elapsed*(.0028-.011*shape[2*i])
      const layer=i%3===0?1.84:11.92
      if(p.z>2.992)p.z-=layer
      if(p.z<2.992-layer)p.z+=layer
      p.toArray(xyz,n)
    }
    elapsed=0;geo.attributes.position.needsUpdate=true
  }
  function prepare(camera,mag,pixels){
    const u=clamp((mag-2.6)/10.5)
    o.visible=u>0
    if(!o.visible){previous=0;return}
    const eye=camera.position,m=camera.matrixWorld.elements,proj=camera.projectionMatrix.elements
    mat.uniforms.intensity.value=u*u*(3-2*u)
    mat.uniforms.pixels.value=pixels
    const sx=-m[8]/m[10],sy=-m[9]/m[10]
    const rx=3.12/proj[0],ry=3.12/proj[5]
    for(let i=0;i<count;i++){
      const n=3*i,d=eye.z-xyz[n+2]
      const w=Math.max(.87,d*rx),h=Math.max(.55,d*ry)
      const x=eye.x+d*sx-w*.5,y=eye.y+d*sy-h*.5
      if(!previous){xyz[n]=x+w*rand();xyz[n+1]=y+h*rand();continue}
      xyz[n]-=w*Math.floor((xyz[n]-x)/w)
      xyz[n+1]-=h*Math.floor((xyz[n+1]-y)/h)
    }
    previous=mag;geo.attributes.position.needsUpdate=true
  }
  return {o,prepare,move,count}
}
