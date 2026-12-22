import {T,V,shader,rand,clamp,mix,pi,tau,sin,cos,pow,max,min,abs,rgb,sqrt,exp} from './core.js'
import {Rig,Skin,blend} from './rig.js'
import {Membranes,finVertex} from './membranes.js'
import {species} from './species.js'
function material(k,s,membranes,translucent){
  const m=shader(`
    vec2 px=U*1254.;
    float alpha=1.;
    vec3 eyeDir=normalize(cameraPosition-P);
    vec3 scales=swatch(vec2(-L.x*3.25,L.y*3.6),vec2(0.));
    float luma=dot(scales,vec3(.29,.59,.12));
    float sheen=pow(max(0.,dot(normalize(vec3(.03,1.,.51)+eyeDir),n)),18.);
    float edge=1.-abs(dot(n,eyeDir));
    vec2 pick=U;
    #if KIND == 2 || KIND == 0 || KIND == 5
      // Replace the source pectoral footprint with nearby skin. The anatomical fin
      // is a separate, socket-driven surface and cannot remain painted onto the flank.
      if(D.x< -1.5){
        vec2 st=(px-pect.xy)/pect.zw;
        float w=1.-smoothstep(.75,1.08,length(st));
        #if KIND == 2
          pick.y=mix(pick.y,(871.+st.y*18.)/1254.,w);
        #else
          pick.x-=w*.057;
          pick.y+=w*.038;
        #endif
      }
    #endif
    #if SECOND == 1
      c=texture2D(fishB,pick).rgb;
    #else
      c=texture2D(fishA,pick).rgb;
    #endif
    #if KIND == 6
      c=texture2D(reefAtlas,pick).rgb;
    #endif
    if(D.x< -1.5){
      float g=(1.-smoothstep(.03,.35,abs(L.y)))*smoothstep(.03,.25,.49-L.x);
      float grain=noise3(L*294.);
      c*=.98+.092*(grain-.5)+.47*(luma-.47)*g;
      c+=vec3(.046,.092,.135)*sheen*(.3+luma)*g;
      c+=vec3(.017,.036,.048)*pow(edge,3.);
      c*=.94+.08*fbm(L*20.);
      if(D.x< -2.5)c*=.35;
    }else if(D.x<0.){
      // Corneal dome, iris fibres, limbal ring and moving double catchlight.
      float radius=D.z;
      float ring=smoothstep(.41,.54,radius)*(1.-smoothstep(.83,1.,radius));
      #if KIND == 6
        c=vec3(.96,.62,.18)*ring;
      #endif
      c=mix(c,vec3(.009,.014,.026),1.-smoothstep(.37,.52,radius));
      c+=ring*.023*sin(D.y*220.);
      vec3 reflection=reflect(-eyeDir,n);
      c+=vec3(.8,.96,1.)*pow(max(0.,dot(reflection,normalize(vec3(-.2,.72,.68)))),96.);
      c+=.084*smoothstep(.37,.71,reflection.y);
    }else{
      vec3 face=normalize(cross(dFdx(P),dFdy(P)));
      n=face;
      float tip=D.z;
      vec3 strands=swatch(vec2(tip,.04+D.y*(D.x==0.?1.48:1.75)),vec2(1.,0.));
      float rib=dot(strands,vec3(.24,.58,.18));
      c*=.74+.58*rib;
      alpha=clamp(.89-.29*tip+.42*(rib-.39),.25,1.);
      if(D.x==3.||D.x==4.)alpha*=.72;
      if(D.x==7.)alpha*=.92;
      #if KIND == 3 || KIND == 4
        alpha*=.77;
      #endif
      c+=vec3(.036,.054,.072)*tip*(.4+rib);
    }
    vec3 painted=lit(c,n,.082,D.x<0.?.08:.115,.94);
    // Keep detail of already shaded pigment in the lower half of deep-bodied fish.
    vec3 col=mix(painted,fog(c*vec3(.91,.97,1.06)),.36*(1.-night));
    col+=.048*vec3(.49,.8,1.)*sheen;
    gl_FragColor=vec4(col,alpha);
  `,{defines:{KIND:k,SECOND:s.b?1:0},transparent:translucent,depthWrite:true,forceSinglePass:true},
    'D=detail;'+(translucent?finVertex:''),{sheet:{value:membranes.texture},pect:{value:new T.Vector4((s.pec[0]+s.pec[2])*.5,(s.pec[1]+s.pec[3])*.5,(s.pec[0]-s.pec[2])*.71,s.pec[4]*1.17)}})
  m.vertexShader='attribute vec3 detail; varying vec3 D; uniform highp sampler2D sheet; '+m.vertexShader
  m.fragmentShader='varying vec3 D;uniform vec4 pect; '+m.fragmentShader
  return m
}
function spline(arr,t,j){
  const k=clamp(t)*(arr.length-1),i=min(k|0,arr.length-2),f=k-i
  const p=arr[max(i-1,0)][j],q=arr[i][j],r=arr[i+1][j],s=arr[min(arr.length-1,i+2)][j]
  return q+f*.5*(r-p+f*(2*p-5*q+4*r-s+f*(3*(q-r)+s-p)))
}
export function model(parent,k,size){
  const s=species[k],body=s.body,nose=body[0][0],ped=body.at(-1)[0],scale=nose-min(...s.tail.map(q=>q[0]))
  const axisY=(body.at(-1)[1]+body.at(-1)[2])*.5
  const px=(x,y,z=0)=>new V(.5+(x-nose)/scale,(axisY-y)/scale,z)
  function section(x){
    x=clamp(x,ped,nose)
    let i=0
    while(i<body.length-2&&body[i+1][0]>x)i++
    const f=(body[i][0]-x)/(body[i][0]-body[i+1][0]),t=(i+f)/(body.length-1)
    const top=spline(body,t,1),bottom=spline(body,t,2)
    const a=clamp((nose-x)/(nose-ped)),thick=s.width*pow(sin(pi*a**.76),.67)*(.94+.12*cos(a*3.14))+.006
    return {top,bottom,thick}
  }
  function depth(x,y){
    const {top,bottom,thick}=section(x)
    return thick*sqrt(max(.001,1-((y-(top+bottom)*.5)/max(1,(bottom-top)*.5))**2))
  }
  const rig=new Rig(parent,s.name),fish=rig.root,skin=new Skin(),fins=new Skin()
  const anchor=.275,base=px(ped,axisY).x,white=rgb('#fff')
  const bones=rig.bones,membranes=new Membranes(k)
  for(let i=0;i<=12;i++)rig.joint(i?'椎骨 '+i:'头骨',new V(mix(anchor,base,i/12),0,0),i-1)
  const tailJoint=rig.joint('尾鳍基部',new V(base,0,0),12)
  const jaw=rig.joint('下颌',px(nose-scale*.086,s.mouth),0)
  const spineAt=x=>blend(0,13,(anchor-x)/(anchor-base))
  const packed=(v,b,x,y,id=-2,a=0,w=0)=>[v,white,b,x/1254,y/1254,id,a,w]
  skin.surface(64,100,(u,v)=>{
    const x=mix(nose,ped,v),{top,bottom,thick}=section(x),ph=tau*u
    let y=mix(top,bottom,.5-.5*cos(ph))
    const pore=exp(-((x-s.eye[0])**2+(y-s.eye[1])**2)/(s.eye[2]**2*1.58))
    const lip=exp(-((x-nose)**2/136+(y-s.mouth)**2/9))
    const z=sin(ph)*thick*(1-.34*lip)+Math.sign(sin(ph))*.004*pore
    const p=px(x-3.1*lip,y,z)
    const open=clamp((y-s.mouth+2)/6)*clamp((x-nose+.097*scale)/(.074*scale))
    return packed(p,open>0?[0,jaw,open]:spineAt(p.x),x,y)
  },true,true)
  for(const [x,idx] of [[nose,0],[ped,12]]){
    const {top,bottom,thick}=section(x)
    skin.surface(36,5,(u,v)=>{
      const y=mix(top,bottom,.5-.5*cos(tau*u)*v)
      return packed(px(x,y,thick*sin(tau*u)*v),idx,x,y,idx?-2:-3)
    },true)
  }
  const [ex,ey,er]=s.eye,[sx,sy,tx,ty,r]=s.pec
  const sockets=[],pelvic=[]
  for(const side of [1,-1]){
    skin.surface(48,18,(u,v)=>{
      const x=ex+er*v*cos(tau*u),y=ey+er*v*sin(tau*u)
      const z=depth(x,y)+.0023+.019*sqrt(max(0,1-v*v))
      return packed(px(x,y,side*z),0,x,y,-1,u,v)
    },true,side<0)
    const joint=rig.joint('胸鳍 '+side,px(sx,sy,side*depth(sx,sy)),0)
    sockets.push(joint)
    fins.surface(40,18,(u,v)=>{
      const arc=sin(pi*u),w=(u-.5)*2
      const x=mix(sx,tx+(1-arc)*r*.69,v),y=mix(sy+w*.12*r,ty+w*r,v)
      const z=side*(depth(sx,sy)+.002+v*.039+sin(pi*v)*.024)
      return packed(px(x,y,z),joint,x,y,side>0?3:4,u,v)
    })
    const mx=mix(nose,ped,.391),my=section(mx).bottom-7,pt=px(mx,my,.024*side)
    const idx=rig.joint('腹鳍 '+side,pt,spineAt(pt.x)[0])
    pelvic.push(idx)
    fins.surface(24,14,(u,v)=>{
      const p=pt.clone().add(new V(-(.105+.045*sin(u*pi))*v,-v*(.019+.061*u),side*.035*v))
      return packed(p,idx,mix(mx,mx-49,v),my-6-u*18,side>0?5:6,u,v)
    })
  }
  const sectionEnd=section(ped)
  fins.surface(64,28,(u,v)=>{
    const x=mix(ped+6,spline(s.tail,u,0),v),y=mix(mix(sectionEnd.top+1,sectionEnd.bottom-1,u),spline(s.tail,u,1),v)
    const p=px(x,y,.0021*sin(u*119)*v)
    return packed(p,[12,tailJoint,clamp(v*4)],x,y,0,u,v)
  })
  for(const [id,[start,end,edge]] of [[1,s.dorsal],[2,s.anal]]){
    fins.surface(80,20,(u,v)=>{
      const x0=mix(start,end,u),y0=id===1?section(x0).top+5:section(x0).bottom-5
      const x=mix(x0,spline(edge,u,0),v),y=mix(y0,spline(edge,u,1),v)
      const p=px(x,y,.0019*sin(u*155)*v)
      return packed(p,spineAt(px(x0,y0).x),x,y,id,u,v)
    })
  }
  if(k===5){
    const ribbon=[[1064,768,790],[1021,738,774],[970,715,762],[895,709,734],[804,707,718],[729,710,714],[661,718,721],[629,731,733]]
    fins.surface(22,70,(u,v)=>{
      const x=spline(ribbon,v,0),y=mix(spline(ribbon,v,1),spline(ribbon,v,2),u)
      return packed(px(x,y,.003*sin(u*18)),spineAt(.15),x,y,7,u,v)
    })
  }
  const bodyLOD=skin.distances(rig.attach(skin,material(k,s,membranes,false),'鱼体、鳃盖与角膜'))
  const finLOD=fins.distances(rig.attach(fins,material(k,s,membranes,true),'弹性鳍膜'))
  fish.scale.setScalar(size)
  return {fish,rig,membranes,lod(px){bodyLOD(px);finLOD(px)},beat:{value:rand(0,tau)},spine:Array.from({length:13},()=>new V()),sockets,pelvic,jaw,tailJoint,
    base,anchor,halfHeight:max(...s.body.map(a=>(a[2]-a[1])*.5/scale)),halfWidth:s.width}
}
