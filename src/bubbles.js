import {T,V,uni,rand,clamp,sin,cos} from './core.js'
export function bubbles(scene,water){
  const count=334
  const p=new V(),v=new V(),data=new Float32Array(count*3),radii=new Float32Array(count)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(data,3))
  geo.setAttribute('radius',new T.BufferAttribute(radii,1))
  function birth(i,init){
    const bank=i%7
    let depth=bank===0?rand(-5.4,-5.1):bank===1?rand(-3.8,-3.47):rand(-1.22,-.78)
    const y=init?rand(1.2,8.95):rand(1.25,1.76)
    p.set((bank===0?-2.65:bank===1?5.83:i%2?-8.86:8.27)+rand(-.085,.085)+rand(-.032,.032)*y,y,depth)
    p.toArray(data,i*3)
  }
  for(let i=0;i<count;i++){radii[i]=rand(.008,.028);birth(i,true)}
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{night:uni.night,height:{value:1024}},
    vertexShader:`attribute float radius;
    uniform float height;
    void main(){
      vec4 v=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*v;
      gl_PointSize=clamp(height*projectionMatrix[1][1]*radius/-v.z,1.4,22.);
    }`,
    fragmentShader:`uniform float night;void main(){
      vec2 uv=gl_PointCoord*2.-1.;float r=length(uv);
      if(r>1.)discard;
      float spot=exp(-19.*dot(uv+.41,uv+.41));
      float fresnel=smoothstep(.57,.91,r);
      vec3 c=mix(vec3(.021,.158,.22),vec3(.69,.94,1.),spot+fresnel*.71);
      gl_FragColor=vec4(c*mix(vec3(1.),vec3(.15,.31,.54),night),(spot+.49*fresnel+.11)*(1.-smoothstep(.85,1.,r)));
    }`})
  const particles=new T.Points(geo,m)
  particles.name='微气泡'
  particles.frustumCulled=false
  scene.add(particles)
  particles.onBeforeRender=r=>{m.uniforms.height.value=r.getRenderTarget()?.height||r.domElement.height}
  return (dt,t)=>{
    for(let i=0;i<count;i++){
      p.fromArray(data,3*i)
      water.sample(p,v)
      p.addScaledVector(v,dt*.34)
      p.x+=dt*.106*sin(i*3+t*4);p.z+=dt*.08*cos(t*5+i)
      p.y+=dt*(.74+radii[i]*26)
      if(p.y>8.925||Math.abs(p.x)>9.94||p.z>2.94||p.z< -8.94)birth(i,false)
      else p.toArray(data,3*i)
    }
    geo.attributes.position.needsUpdate=true
  }
}
