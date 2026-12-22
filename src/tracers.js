import {T,V,rand,clamp} from './core.js'
// Midpoint integration of the instantaneous velocity field, in world space.
export function streamlines(scene,water){
  const count=920,segments=12
  const lines=new Float32Array(count*segments*6)
  const geometry=new T.BufferGeometry()
  const position=new T.BufferAttribute(lines,3).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position',position)
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying float strength;
      void main(){
        strength=float(gl_VertexID%24)/23.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying float strength;
      void main(){gl_FragColor=vec4(.26+.52*strength,.96,1.,.61*strength);}`})
  const obj=new T.LineSegments(geometry,mat)
  obj.name='瞬时流线';obj.frustumCulled=false;obj.visible=false;scene.add(obj)
  const points=Array.from({length:count},()=>new V(rand(-9.8,9.8),rand(.27,8.85),rand(-8.87,2.88)))
  const v=new V(),mid=new V(),q=new V()
  function update(){
    if(!obj.visible)return
    let i=0
    for(const p of points){
      q.copy(p)
      for(let j=0;j<segments;j++){
        q.toArray(lines,i)
        water.sample(q,v,1)
        mid.copy(q).addScaledVector(v,.035)
        water.sample(mid,v,1)
        q.addScaledVector(v,.07)
        q.x=clamp(q.x,-9.98,9.98);q.y=clamp(q.y,.18,8.96);q.z=clamp(q.z,-8.98,2.98)
        q.toArray(lines,i+3);i+=6
      }
    }
    position.needsUpdate=true
  }
  return {obj,update,toggle(){obj.visible=!obj.visible;update();return obj.visible}}
}
