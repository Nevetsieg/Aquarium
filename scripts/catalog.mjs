// A CPU inspection render of each exported GLB after reloading. It is intentionally
// independent of the aquarium renderer, environment maps and custom shaders.
import * as T from 'three'
import {execFileSync} from 'node:child_process'
const cols=4,rows=4,cw=650,ch=398,w=cols*cw,h=rows*ch+128
const rgb=Buffer.alloc(w*h*3),depth=new Float32Array(w*h).fill(-Infinity)
const labels=[]
function label(string,x,y,size,color,weight=''){
  labels.push("drawtext=fontfile='C\\:/Windows/Fonts/msyh"+weight+".ttc':text='"+string+"':fontcolor="+color+":fontsize="+size+":x="+x+":y="+y)
}
label('潮汐    /    海水缸生物模型',34,35,46,'0xe6f4f3','bd')
label('16  GLB     /     32  ANIMATION CLIPS',w-512,57,24,'0x8bc4cf')
for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*3,u=(x%cw)/cw,v=((y-128)%ch)/ch
  const halo=y<128?0:Math.exp(-((u-.54)**2*6+(v-.41)**2*5))
  const line=y===126||y>128&&(x%cw===0||(y-128)%ch===0)
  rgb[i]=5+halo*6+line*21;rgb[i+1]=18+halo*24+line*31;rgb[i+2]=29+halo*37+line*33
}
const light=new T.Vector3(-.29,.79,.67).normalize()
const eye=new T.Vector3(0,0,1)
const half=light.clone().add(eye).normalize()
export function drawModel(scene,clip,info,index){
  const mixer=new T.AnimationMixer(scene)
  mixer.clipAction(clip).play()
  mixer.setTime(info.name==='珊瑚蟹'?1.1:.43)
  scene.updateMatrixWorld(true)
  const ox=index%cols*cw,oy=Math.floor(index/cols)*ch+128
  const bones=info.bones-1
  label(String(index+1).padStart(2,'0')+'    '+info.name,ox+32,oy+306,30,'0xe1ecf3','bd')
  label(info.file+'     /     '+bones+' 骨骼     /     '+info.triangles.toLocaleString('en-US')+' 三角形',ox+33,oy+355,18,'0x84b2bd')
  const bounds=new T.Box3(),items=[]
  const tilt=info.name==='海星'?1.15:info.name==='珊瑚蟹'?.42:info.name==='五爪贝'?.49:info.finEnergy?.062:.23
  const yaw=info.name==='珊瑚蟹'?.29:info.finEnergy?-.107:-.24
  const view=new T.Quaternion().setFromEuler(new T.Euler(tilt,yaw,0,'XYZ'))
  scene.traverse(m=>{
    if(!m.isSkinnedMesh)return
    m.skeleton.update()
    const {position,normal,skinIndex,skinWeight,uv,color}=m.geometry.attributes
    const p=[],n=[],a=new T.Vector3(),b=new T.Vector3()
    const bones=m.skeleton.bones.map((_,j)=>new T.Matrix3().setFromMatrix4(new T.Matrix4().fromArray(m.skeleton.boneMatrices,j*16)))
    for(let i=0;i<position.count;i++){
      const v=m.getVertexPosition(i,new T.Vector3()).applyMatrix4(m.matrixWorld).applyQuaternion(view)
      bounds.expandByPoint(v);p.push(v)
      a.fromBufferAttribute(normal,i);b.copy(a)
      a.applyMatrix3(bones[skinIndex.getX(i)]).multiplyScalar(skinWeight.getX(i))
      b.applyMatrix3(bones[skinIndex.getY(i)]).multiplyScalar(skinWeight.getY(i))
      n.push(a.clone().add(b).applyQuaternion(view).normalize())
    }
    items.push({p,n,uv:uv?.array,col:color.array,idx:m.geometry.index.array,map:m.material.map?.image,alpha:m.material.opacity})
  })
  const size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3())
  const scale=Math.min((cw-85)/size.x,252/size.y)
  const normal=new T.Vector3()
  for(const {p,n,uv,col,idx,map,alpha} of items){
    for(const v of p){
      v.x=ox+cw*.5+(v.x-center.x)*scale
      v.y=oy+153-(v.y-center.y)*scale
    }
    for(let i=0;i<idx.length;i+=3){
      const a=idx[i],b=idx[i+1],c=idx[i+2],A=p[a],B=p[b],C=p[c]
      const ab=B.x-A.x,ac=C.x-A.x,db=B.y-A.y,dc=C.y-A.y
      const area=ab*dc-ac*db
      if(Math.abs(area)<1e-8)continue
      const left=Math.ceil(Math.min(A.x,B.x,C.x)),right=Math.max(A.x,B.x,C.x)
      const top=Math.ceil(Math.min(A.y,B.y,C.y)),bottom=Math.max(A.y,B.y,C.y)
      for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
        const s=((x-A.x)*dc-(y-A.y)*ac)/area,t=(ab*(y-A.y)-db*(x-A.x))/area,r=1-s-t
        if(r<0||s<0||t<0)continue
        const z=r*A.z+s*B.z+t*C.z,key=x+w*y
        if(z<=depth[key])continue
        depth[key]=z
        normal.copy(n[a]).multiplyScalar(r).addScaledVector(n[b],s).addScaledVector(n[c],t).normalize()
        if(area>0)normal.negate()
        const diffuse=.57+.48*Math.max(0,normal.dot(light))+.092*normal.y
        const shine=34*Math.max(0,normal.dot(half))**42+12*(1-Math.abs(normal.z))**3
        let pixel=0
        if(map){
          const u=r*uv[2*a]+s*uv[2*b]+t*uv[2*c],v=r*uv[2*a+1]+s*uv[2*b+1]+t*uv[2*c+1]
          pixel=4*(Math.floor((u%1+1)%1*map.width)+map.width*Math.floor((v%1+1)%1*map.height))
        }
        for(let l=0;l<3;l++){
          const linear=r*col[3*a+l]+s*col[3*b+l]+t*col[3*c+l]
          const albedo=Math.pow(linear,1/2.2)*(map?map.data[pixel+l]:255)
          rgb[key*3+l]=(1-alpha)*rgb[key*3+l]+alpha*Math.min(255,albedo*diffuse+shine)
        }
      }
    }
  }
}
export function saveCatalog(){
  execFileSync('ffmpeg',['-v','error','-y','-f','rawvideo','-s',w+'x'+h,'-pix_fmt','rgb24','-i','-','-frames:v','1','-vf',labels.join(','),'-q:v','2','models/catalog.jpg'],{input:rgb,windowsHide:true})
}
