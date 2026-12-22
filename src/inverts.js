import {V,Shape,mesh,group,shader,rand,noise,clamp,mix,pi,tau,sin,cos,pow,max,abs,rgb,sqrt} from './core.js'
import {Rig,Skin,blend} from './rig.js'
import {walker} from './star.js'
const porous=shader(`
  float p=noise3(P*54.),q=noise3(P*113.);
  c*=.81+.24*q+.19*p-.45*smoothstep(.71,.81,p);
  n=normalize(n+.34*(vec3(q,p,noise3(P*86.))-.5));
  gl_FragColor=vec4(lit(c,n,.11,.09,lightMask(P)),1.);
`)
function sponge(parent,x,y,z,r,h,base,edge,count){
  const s=new Shape(),a=rgb(base),b=rgb(edge)
  for(let i=0;i<count;i++){
    const phi=2.4*i,spread=sqrt(i/count),radius=r*rand(.12,.225),height=h*rand(.52,1.14)*(1-.24*spread)
    const dir=new V(cos(phi)*spread*r,height,sin(phi)*spread*r*.7)
    s.patch(28,18,(u,v,k,j)=>{
      const f=u*tau,p=Math.min(j/14,1),lip=j>14
      const w=radius*(.68+.34*p+.065*sin(6*p+phi)+.045*sin(f*7+p*3))*(lip?[.94,.76,.66,.23][j-15]:1)
      const elev=lip?[1.026,1.009,.91,.44][j-15]:p
      let q=dir.clone().multiplyScalar(.43+.57*p)
      q.x+=w*cos(f)+.073*sin(p*3+phi);q.z+=w*sin(f)
      q.y=elev*height-.09+p*(.031*sin(f*3+phi)-w*.68*sin(f))
      let col=a.clone().multiplyScalar(.63+.36*p).lerp(b,p**7)
      if(j>=16)col.multiplyScalar([.78,.29,.035][j-16])
      return [q,col]
    },true)
  }
  mesh(parent,s.geo(),porous,'管海绵',x,y,z)
}
const mantle=shader(`
  float g=noise3(P*22.);
  float f=.5+.5*sin(U.y*26.+g*4.+sin(U.x*36.));
  vec3 skin=mix(vec3(.028,.12,.43),c,f);
  skin=mix(skin,vec3(.17,.95,1.),smoothstep(.64,.77,noise3(P*45.)));
  skin*=.51+.65*smoothstep(.08,.37,U.y);
  skin*=1.-.72*smoothstep(.83,1.,U.y);
  gl_FragColor=vec4(lit(skin,n,.37,.31,lightMask(P)),1.);
`)
function clam(parent,x,y,z,scale,angle,color){
  const rig=new Rig(parent,'五爪贝'),o=rig.root
  const shell=new Skin(),sk=new Skin()
  rig.joint('铰合部',new V())
  for(const side of [-1,1]){
    const joint=rig.joint('壳瓣 '+side,new V(),0)
    const shape=(u,v)=>{
      const f=pi*u,fold=sin(11*f+.34*sin(f*5))
      const q=pow(max(.0001,sin(f)),.62)
      return new V(.72*cos(f)*(.67+.33*v),(.51+.121*fold)*q*v+.045*v,side*q*(.198+.068*fold+.122*sin(v*2.7))*(.2+.8*v))
    }
    shell.surface(128,36,(u,v)=>{
      const p=shape(u,v),band=.87+.12*sin(68*v+sin(u*18))
      return [p,rgb('#fdddb1').multiplyScalar(band*(.39+.61*v)),joint]
    })
    sk.surface(128,32,(u,v)=>{
      const p=shape(u,1)
      p.z*=1.17*v
      p.y+=.023+.117*sin(v*pi)-.069*(1-v)
      return [p,rgb(color),[0,joint,v]]
    })
  }
  rig.attach(shell,porous,'贝壳')
  rig.attach(sk,mantle,'外套膜')
  o.position.set(x,y,z);o.rotation.y=angle;o.scale.setScalar(scale)
  let time=0,touched=-10
  return {rig,root:o,startle(){touched=time},move(t){
    time=t
    const gape=.047*sin(t*.71+x)-.17*max(0,sin(t*.59+x))**20-.36*clamp((t-touched)*5)*Math.exp(-.59*(t-touched))
    rig.bones[1].rotation.x=-gape;rig.bones[2].rotation.x=gape
  }}
}
function star(parent,x,y,z,size,angle,tilt,color){
  const rig=new Rig(parent,'海星'),o=rig.root
  rig.joint('中央盘',new V())
  const s=new Skin(),a=rgb(color)
  for(let i=0;i<5;i++){
    const f=i*tau/5
    for(let j=0;j<6;j++)rig.joint('腕 '+i+' · '+j,new V(cos(f),0,sin(f)).multiplyScalar(j*.2*size),j?i*6+j:0)
    s.surface(28,48,(u,v)=>{
      const q=tau*u,r=(.222*(1-v)**.77+.085*max(0,1-v*4))+.011
      const along=v+.018,across=cos(q)*r+.082*sin(v*4+i)*v
      const bump=.018*pow(max(0,sin(v*57)),5)*pow(max(0,cos(q*6+pi)),4)
      let p=new V(cos(f)*along-sin(f)*across,r*.61*sin(q)+.067*(1-v)+bump,sin(f)*along+cos(f)*across)
      const shade=a.clone().lerp(rgb('#ffdb89'),clamp(43*bump+.66*max(0,-sin(q))**3))
      return [p.multiplyScalar(size),shade,blend(1+i*6,6,v)]
    },true)
    // Paired rows of podia also read from below when the animal is on glass.
    for(let k=0;k<19;k++)for(const side of [-1,1]){
      const v=.12+.044*k,r=.222*(1-v)**.77+.085*max(0,1-v*4)+.011
      const offset=side*r*.292+.082*sin(v*4+i)*v
      const center=new V(cos(f)*(v+.018)-sin(f)*offset,-r*.55+.067*(1-v),sin(f)*(v+.018)+cos(f)*offset)
      s.surface(7,4,(u,t)=>{
        const w=.018*(1-.41*v)*(.64+.36*sin(t*7.1))
        const p=center.clone().add(new V(w*cos(tau*u),-.032*t,w*sin(tau*u)))
        return [p.multiplyScalar(size),rgb(t>.72?'#fff0ae':'#eaab6a'),blend(1+i*6,6,v)]
      },true)
    }
  }
  rig.attach(s,porous,'管足与腕')
  return walker(parent.parent,rig,x,size,angle)
}
export function inverts(scene){
  const root=group(scene,'礁栖无脊椎动物')
  sponge(root,-8.4,.74,-.42,.84,1.65,'#d95516','#ffc85a',13)
  sponge(root,-3.15,1.68,.37,.5,1.11,'#eb6629','#ffdd75',8)
  sponge(root,1.34,.83,-3.43,.45,1.14,'#d64c24','#fea85e',8)
  sponge(root,7.58,.74,.34,.65,1.29,'#9b428c','#ffbdcb',8)
  const animals=[
    clam(root,-3.46,.21,1.87,1.09,-.25,'#3088ff'),
    clam(root,5.63,.18,1.82,.88,.25,'#18e7c2'),
    star(root,-6.49,.62,1.78,.53,-.42,1.16,'#fc5321'),
    star(root,7.18,.32,1.92,.54,.24,.21,'#fd7829')
  ]
  return {animals,move(t){for(const a of animals)a.move(t)}}
}
