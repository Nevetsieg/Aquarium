import {T,V,mesh,group,shader,uni,rand,clamp,sin,cos} from './core.js'
import {seaState} from './caustics.js'
import {sandColumns} from './anatomy.js'
const waterWall=shader(`
  float h=clamp(P.y/9.,0.,1.);
  vec2 q=vec2(P.x,P.y);
  float edge=smoothstep(7.5,10.,abs(P.x));
  float k=q.x+.29*q.y+.15*sin(.84*t+.4*q.y);
  float a=fbm(vec3(k*.94,q.y*.17,t*.087));
  float b=fbm(vec3((q.x-.16*q.y)*2.1,q.y*.13,t*.116));
  float shaft=smoothstep(.33,.9,a)*.48+smoothstep(.42,.93,b)*.24;
  float hotspot=pow(max(0.,cos(q.x*.74+.7)),4.)*.52;
  c=mix(vec3(.006,.036,.105),vec3(.008,.264,.436),pow(h,1.31));
  c+=vec3(.013,.292,.35)*(shaft+hotspot*.31)*(.29+.81*h);
  c+=vec3(.042,.185,.246)*pow(h,7.)*(a+.2);
  c+=vec3(.011,.075,.112)*caustic(P.xz+(8.985-P.y)*vec2(-.32,.26))*h*h;
  c*=.881;
  c*=1.-edge*.45;
  if(P.z>-8.99)c*=.64+.24*(P.z+9.)/12.;
  gl_FragColor=vec4(c*mix(vec3(1.),vec3(.054,.154,.318),night),1.);
`)
const surface=shader(`
  vec2 u=P.xz+L.z*vec2(1.7,-2.1);
  vec3 b=vec3(u*vec2(.53,.87),.51*t);
  float a=fbm(b+vec3(t*.5,0.,0.)),d=fbm(b*1.94-vec3(t*.537,0.,0.));
  vec3 rays=texture2D(rippleMap,(u+vec2(13.5,9.75))/vec2(24.,16.)).rgb;
  float ca=caustic(u)+.7*smoothstep(.15,.55,rays.g*.68+rays.r*.32);
  float h=pow(max(0.,sin(u.x*.77+.5*a+1.6)),4.);
  float mirror=smoothstep(.38,.72,a*.58+d*.42);
  vec3 col=mix(vec3(.012,.19,.32),vec3(.018,.4,.61),mirror);
  col+=vec3(.25,.58,.71)*pow(mirror,5.)*(.46+h)*(.6+ca);
  vec3 r=reflect(normalize(P-cameraPosition),n);
  float reflection=pow(max(0.,1.-abs(r.y+.257+sin(r.x*11.+.45)*.045)*2.65),6.);
  col+=vec3(.21,.41,.53)*ca+vec3(.20,.42,.55)*reflection*(.33+h);
  col+=vec3(.37,.76,.93)*smoothstep(2.89,3.,u.y)*(.24+a);
  gl_FragColor=vec4(col*mix(vec3(1.),vec3(.045,.147,.31),night),1.);
`,{},`
  vec2 at=vec2(p.x,-p.y-3.);
  L.z=waterHeight(at);
  p.z+=L.z;
  vec3 sn=surfaceNormal(at);
  n=vec3(sn.x,-sn.z,sn.y);
`)
surface.vertexShader=surface.vertexShader.replace('void main(){',seaState+'\nvoid main(){')
function flat(s,opacity=1){
  return new T.ShaderMaterial({transparent:opacity<1,depthWrite:opacity===1,
    uniforms:{tint:{value:new T.Color(s).convertLinearToSRGB()}},
    vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 tint;void main(){gl_FragColor=vec4(tint,'+opacity.toFixed(3)+');}'})
}
export function tank(scene,waves){
  surface.uniforms.heights={value:waves.texture}
  const sides=[]
  const root=group(scene,'超白玻璃缸')
  const box=(x,y,z,w,h,d,m)=>mesh(root,new T.BoxGeometry(w,h,d),m,'缸体',x,y,z)
  mesh(root,new T.PlaneGeometry(20,9.32),waterWall,'背板',0,4.48,-9.01)
  for(const s of [-1,1]){
    const mirror=new T.WebGLRenderTarget(384,896)
    const cam=new T.PerspectiveCamera()
    const mat=shader(`
      vec4 uvp=mirrorVP*vec4(P,1.);
      vec2 uv=uvp.xy/uvp.w*.5+.5;
      vec3 color=texture2D(reflection,uv).rgb;
      float v=.31+.4*smoothstep(-9.,3.,P.z);
      color*=vec3(.69,.78,.85)*v;
      color+=vec3(.012,.139,.217)*(.36+.85*P.y/9.)*(1.-.78*night);
      color+=vec3(.005,.032,.047)*noise3(vec3(P.z*.84,P.y*.19,t*.13));
      gl_FragColor=vec4(color,1.);
    `,{},'',{reflection:{value:mirror.texture},mirrorVP:{value:new T.Matrix4()}})
    mat.fragmentShader='uniform mat4 mirrorVP; uniform sampler2D reflection; '+mat.fragmentShader
    mesh(root,new T.PlaneGeometry(12.02,9.18),mat,'侧壁',s*10,4.5,-3).rotation.y=-s*Math.PI*.5
    sides.push({cam,mirror,mat,s})
    box(s*10.046,4.58,3.027,.092,9.72,.079,flat('#244557'))
    box(s*10.02,4.58,3.074,.013,9.72,.016,flat('#80afbd'))
    box(s*9.992,4.58,3.036,.016,9.72,.041,flat('#102938'))
    box(s*10,9.42,-3,.025,.023,12,flat('#395365',.54))
    box(s*10,4.56,-9,.014,9.66,.018,flat('#325472',.36))
  }
  mesh(root,new T.PlaneGeometry(20.02,12.025,260,156),surface,'水面',0,8.985,-3).rotation.x=-Math.PI*.5
  box(0,9.42,3.035,20.11,.018,.024,flat('#476271',.68))
  box(0,9.41,-8.99,20,.014,.025,flat('#162932',.64))
  box(0,-.077,-3,20.04,.214,12.09,flat('#677788'))
  box(0,.026,3.05,20,.021,.022,flat('#9ab3bf'))
  box(0,-.208,-3,20.25,.134,12.22,flat('#09111a'))
  box(0,-.286,-3,20.28,.022,12.25,flat('#26333c'))
  const seam=shader(`
    vec2 st=vec2(P.x,P.y)/3.72;
    vec3 chips=texture2D(sandAlbedo,st).rgb;
    float rough=texture2D(sandNormal,st).r;
    float edge=smoothstep(.22,1.,U.y);
    c=chips*vec3(.69,.755,.91)*(.46+.32*edge+.23*rough);
    c*=.81+.16*noise3(P*6.)+.06*noise3(P*231.);
    gl_FragColor=vec4(c*mix(vec3(1.),vec3(.09,.18,.42),night),1.);
  `)
  seam.fragmentShader='uniform sampler2D sandAlbedo,sandNormal; '+seam.fragmentShader
  // The cutaway meets every vertex of the sand bed exactly, even at 32x.
  const profile=new T.PlaneGeometry(20,.4,sandColumns,1)
  const bed=scene.getObjectByName('珊瑚砂').geometry.attributes.position
  for(let i=0;i<=sandColumns;i++){
    profile.attributes.position.setY(i,bed.getY(i))
    profile.attributes.position.setY(i+sandColumns+1,-.175)
  }
  mesh(root,profile,seam,'砂层截面',0,0,3.001)
  let frame=0,prevEye=new V()
  return (renderer,scene,eye)=>{
    const moved=!eye.equals(prevEye)
    prevEye.copy(eye)
    if(frame++%6&&!moved)return
    root.visible=false
    for(const {cam,mirror,mat,s} of sides){
      const offset=10*s-eye.x,dist=eye.z-3
      if(dist<14&&Math.abs(offset)>dist*.71)continue
      cam.position.set(10*s+offset,eye.y,eye.z)
      const left=-offset/dist,right=-offset/(dist+12)
      const top=(9.13-eye.y)/dist,bottom=(-.15-eye.y)/dist
      cam.projectionMatrix.makePerspective(Math.min(left,right),Math.max(left,right),top,bottom,1,70)
      cam.updateMatrixWorld()
      mat.uniforms.mirrorVP.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
      renderer.setRenderTarget(mirror);renderer.render(scene,cam)
    }
    renderer.setRenderTarget(null);root.visible=true
  }
}
export function plankton(scene,water){
  const count=3860,arr=new Float32Array(count*3),size=new Float32Array(count)
  const p=new V(),v=new V()
  for(let i=0;i<count;i++){
    p.set(rand(-10,10),rand(.2,8.91),rand(-8.97,2.95)).toArray(arr,i*3)
    size[i]=rand(.33,1.34)*(i%13===0?1.57:1)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(arr,3));geo.setAttribute('size',new T.BufferAttribute(size,1))
  const m=new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms:uni,
    vertexShader:`attribute float size;varying float strength;uniform float t;
    void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;
    gl_PointSize=clamp(size*projectionMatrix[1][1]*14./-p.z,1.,5.6);
    strength=(.144+.075*sin(t*.86+position.x*5.))*size;}`,
    fragmentShader:`uniform float night;varying float strength;void main(){
      float r=length(gl_PointCoord-.5);gl_FragColor=vec4(.76,.92,1.,strength*(1.-night*.71)*(1.-smoothstep(.03,.5,r)));}`})
  const obj=new T.Points(geo,m);obj.name='浮游微粒';scene.add(obj)
  return dt=>{
    for(let i=0;i<count;i++){
      p.fromArray(arr,3*i);water.sample(p,v)
      p.addScaledVector(v,dt);p.y+=dt*(size[i]>.97?.137:-.064)
      if(p.y<.2||p.y>8.94||Math.abs(p.x)>10||p.z>2.98||p.z< -8.98)p.set(rand(-9.85,9.85),size[i]>.97?.22:8.91,rand(-8.9,2.9))
      p.toArray(arr,i*3)
    }
    geo.attributes.position.needsUpdate=true
  }
}
export function bake(renderer,scene){
  const cam=new T.OrthographicCamera(-11.75,11.75,9.6,-9.6,.1,46)
  cam.position.set(-6.4,22,2.2);cam.lookAt(0,2,-3);cam.updateMatrixWorld()
  const map=new T.WebGLRenderTarget(3072,1792,{depthTexture:new T.DepthTexture(3072,1792)})
  uni.sunMat.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  scene.overrideMaterial=new T.MeshBasicMaterial({side:T.DoubleSide})
  renderer.setRenderTarget(map);renderer.render(scene,cam);renderer.setRenderTarget(null)
  scene.overrideMaterial.dispose();scene.overrideMaterial=null
  uni.sunMap.value=map.depthTexture
  const moving=new T.WebGLRenderTarget(1536,896,{depthTexture:new T.DepthTexture(1536,896)})
  const replacement=new T.MeshBasicMaterial({side:T.DoubleSide})
  uni.liveMap.value=moving.depthTexture
  cam.layers.set(1)
  let frame=0
  return ()=>{
    if(frame++%3)return
    scene.overrideMaterial=replacement
    renderer.setRenderTarget(moving);renderer.render(scene,cam)
    renderer.setRenderTarget(null);scene.overrideMaterial=null
  }
}
export function composite(renderer,camera){
  const rt=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),samples:2})
  const screen=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,2)
  const m=new T.ShaderMaterial({
    uniforms:{focal:{value:20.1},aperture:{value:.55},lensScale:{value:1},src:{value:rt.texture},depth:{value:rt.depthTexture},pix:{value:new T.Vector2()},...uni,
      proj:{value:new T.Vector2()},view:{value:new T.Vector2()},
      worldFromEye:{value:camera.matrixWorld},invProj:{value:camera.projectionMatrixInverse},shaftSamples:{value:9}},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
    varying vec2 v;uniform sampler2D src,depth;uniform vec2 pix,proj,view;uniform float night,t,focal,aperture,lensScale;
    uniform mat4 worldFromEye,invProj,sunMat;
    uniform sampler2D rippleMap,sunMap;
    uniform int shaftSamples;
    float z(vec2 uv){return proj.x/(proj.y-texture2D(depth,uv).r);}
    // Integrate forward-scattered light only along the visible in-water
    // section of each eye ray. The same refraction field lights the solids.
    vec3 shafts(float limit,float jitter){
      vec3 eye=worldFromEye[3].xyz;
      vec3 ray=mat3(worldFromEye)*(invProj*vec4(v*2.-1.,1.,1.)).xyz;
      float start=(3.-eye.z)/ray.z;
      float end=min(limit,(-9.-eye.z)/ray.z);
      if(ray.y>0.)end=min(end,(8.98-eye.y)/ray.y);
      if(end<=start||night>.999)return vec3(0.);
      float stride=(end-start)/float(shaftSamples);
      float total=0.;
      for(int i=0;i<15;i++){
        if(i>=shaftSamples)break;
        vec3 p=eye+ray*(start+(float(i)+jitter)*stride);
        float h=clamp(p.y/9.,0.,1.);
        vec2 st=(p.xz+vec2(-.32,.26)*(8.985-p.y)+vec2(13.5,9.75))/vec2(24.,16.);
        vec3 flux=textureLod(rippleMap,st,2.46).rgb;
        float energy=mix(flux.r,flux.g,smoothstep(.04,.57,h));
        float beam=smoothstep(.126,.52,energy)+.115*energy;
        vec3 light=(sunMat*vec4(p,1.)).xyz*.5+.5;
        float visible=step(light.z-.003,texture2D(sunMap,light.xy).r);
        total+=visible*beam*(.17+.83*h*h);
      }
      return vec3(.024,.077,.098)*total*stride*(1.-night);
    }
    void main(){
      float center=z(v);
      vec3 c=texture2D(src,v).rgb;
      float occ=0.;vec3 bloom=vec3(0.);
      float phi=6.28*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      vec2 dir=vec2(cos(phi),sin(phi));
      for(int i=1;i<=16;i++){
        dir=mat2(-.737,.675,-.675,-.737)*dir;
        float r=float(i)/16.;
        vec2 uv=v+dir*pix*(1.6+r*r*view.y/max(5.,center));
        float dz=center-z(uv);
        occ+=smoothstep(.015,.12,dz)*(1.-smoothstep(.13,1.4,dz));
        vec3 s=texture2D(src,uv).rgb;
        bloom+=max(vec3(0.),s-.61);
      }
      float coc=min(12.,abs(1./center-1./focal)*aperture*lensScale*.37*view.y*min(1.,focal*.079));
      if(coc>.46){
        vec3 accum=c;
        float weight=1.;
        vec2 axis=vec2(.702,.712);
        for(int i=1;i<=21;i++){
          axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
          vec2 offset=axis*sqrt(float(i)/21.)*coc;
          vec2 uv=clamp(v+offset*pix,vec2(0.),vec2(1.));
          float sampleZ=z(uv);
          float allow=1.-smoothstep(.058,.54,center-sampleZ);
          vec3 q=texture2D(src,uv).rgb;
          float w=allow*(1.+.45*dot(q,q));
          accum+=w*q;weight+=w;
        }
        c=mix(c,accum/weight,smoothstep(.46,1.28,coc));
        occ*=1.-smoothstep(.5,3.,coc)*.85;
        bloom*=.71;
      }
      c*=1.-.037*occ;
      c+=bloom*.021*(1.-night);
      vec3 seed=fract(gl_FragCoord.xyx*vec3(.1031,.1030,.0973));
      seed+=dot(seed,seed.yzx+33.33);
      float noise=fract((seed.x+seed.y)*seed.z);
      c+=shafts(center,.396+.208*noise);
      c*=mix(vec3(1.),vec3(.69,.85,.98),night);
      vec2 screen=v*2.-1.;
      c*=1.04-.105*dot(screen,screen);
      c=(c-.41)*1.028+.41;
      c+=.005*(phi-3.)*.28;
      gl_FragColor=vec4(c,1.);
    }`})
  mesh(screen,new T.PlaneGeometry(2,2),m,'合成')
  // A 1x1 depth read on click includes the deformed, skinned scene. Pack normalized
  // device depth in three bytes so a floating-point render target is not required.
  const picker=new T.Scene(),pixel=new T.WebGLRenderTarget(1,1,{depthBuffer:false}),bytes=new Uint8Array(4)
  const target={value:new T.Vector2()}
  mesh(picker,new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{depth:m.uniforms.depth,target},
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`uniform vec2 target; uniform sampler2D depth;
      void main(){float d=floor(texture2D(depth,target).r*16777215.+.5);
      gl_FragColor=vec4(floor(d/65536.),mod(floor(d/256.),256.),mod(d,256.),255.)/255.;}`
  }),'对焦测距')
  return {
    lens:m.uniforms,
    pick(u,v){
      target.value.set(u,v)
      renderer.setRenderTarget(pixel);renderer.render(picker,cam)
      renderer.readRenderTargetPixels(pixel,0,0,1,1,bytes)
      renderer.setRenderTarget(null)
      const depth=(bytes[0]*65536+bytes[1]*256+bytes[2])/16777215
      if(depth>=.9999)return null
      return new V(u*2-1,v*2-1,depth*2-1).unproject(camera)
    },
    resize(w,h){
      rt.setSize(w,h);m.uniforms.pix.value.set(1/w,1/h)
      m.uniforms.proj.value.set(camera.far*camera.near/(camera.far-camera.near),camera.far/(camera.far-camera.near))
      m.uniforms.view.value.set(w,h*.55)
    },
    render(scene){
      // Account for the narrower field of view of the macro lens.
      m.uniforms.lensScale.value=clamp(.47+.53*camera.projectionMatrix.elements[5]/3.1,1,1.94)
      renderer.setRenderTarget(rt);renderer.render(scene,camera)
      renderer.setRenderTarget(null);renderer.render(screen,cam)
    }
  }
}
