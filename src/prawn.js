import {V,tau,pi,sin,cos,mix,min,max,clamp,abs,rgb,shader} from './core.js'
import {blend} from './rig.js'

// Blue chromatophores on a clear cuticle. Sample in bind space to keep the
// fine grain attached to the individual plates while the abdomen flexes.
export const blueShell=shader(`
  float grain=noise3(L*388.),fine=noise3(L*162.);
  float pool=fbm(L*vec3(19.,34.,32.)+.54*noise3(L*63.));
  vec3 eye=normalize(cameraPosition-P);
  float grazing=pow(1.-clamp(abs(dot(n,eye)),0.,1.),2.);
  float alpha=1.,spec=.18,scatter=.135;
  if(part<1.5){
    c=vec3(.012,.026,.057)+.044*grain;scatter=.0;spec=.32;
  }else if(part<9.5){
    float cloud=smoothstep(.33,.628,pool+.13*(fine-.5));
    float cells=smoothstep(.55,.75,fine+.32*(grain-.5));
    float pale=smoothstep(.734,.87,grain+.088*fine);
    float ridge=exp(-pow(abs(L.z)*69.,2.))*smoothstep(.064,.12,L.y);
    c=mix(c*vec3(.83,.78,.96),vec3(.015,.083,.237),.83*cloud);
    c=mix(c,vec3(.025,.192,.45),.63*cells);
    c+=vec3(.027,.151,.22)*smoothstep(.6,.81,noise3(L*91.))*(1.-cloud);
    c+=vec3(.5,.71,.86)*pale*(.14+.24*pool);
    c+=vec3(.18,.22,.21)*ridge*(.28+fine);
    c*=.81+grain*.39;
    alpha=.69+.21*cloud+.085*cells+grazing*.065;spec=.295;
  }else if(part<10.5){
    c*=.72+.43*fine;alpha=.65+.23*grain;spec=.23;
  }else if(part<11.5){
    c=mix(c,vec3(.025,.17,.42),.63*smoothstep(.5,.71,pool));
    c*=.75+.42*grain;alpha=.77+.13*fine;spec=.22;
  }else if(part<12.5){
    c*=.8+.28*fine;alpha=.81;scatter=.18;
  }else if(part<13.5){
    float ray=pow(abs(cos((U.x-.5)*36.+U.y*1.14)),9.);
    c*=.68+.46*fine+.41*ray;
    c+=vec3(.16,.27,.39)*smoothstep(.77,.85,grain);
    alpha=.52+.19*ray+.24*grazing+.12*fine;spec=.19;
  }else{
    c*=.52+.72*pool+.24*grain;spec=.04;alpha=.86;
  }
  n=normalize(n+.044*(vec3(grain,fine,pool)-.5));
  vec3 col=tissueLight(c,n,spec,scatter,lightMask(P),.017+.084*alpha,.41);
  vec3 r=reflect(-eye,n);
  float window=pow(max(0.,dot(r,normalize(vec3(-.2,.75,.48)))),92.);
  float strip=pow(max(0.,dot(normalize(r.yz+vec2(.0001)),normalize(vec2(.95,.25)))),130.);
  if(part<1.5){
    col=col*.56+vec3(.72,.93,1.)*(1.31*window+.36*strip+.105*grazing);
  }else{
    col+=vec3(.43,.88,1.)*(.09*grazing+.125*strip+.15*window);
  }
  gl_FragColor=vec4(col,min(1.,alpha));
`,{transparent:true,depthWrite:true,forceSinglePass:true},'part=detail.x;')
blueShell.vertexShader='attribute vec3 detail;varying float part; '+blueShell.vertexShader
blueShell.fragmentShader='varying float part; '+blueShell.fragmentShader

// Longitudinal section, from the orbital notch to the last pleonite.
// Columns are x, dorsal edge, ventral edge, half-width.
const contours=[
  [.309,.060,.036,.009],[.282,.083,.003,.035],[.248,.101,-.019,.051],
  [.184,.122,-.042,.065],[.107,.143,-.052,.074],[.022,.154,-.050,.075],
  [-.059,.161,-.039,.072],[-.127,.166,-.032,.069],[-.20,.161,-.027,.062],
  [-.27,.131,-.033,.056],[-.336,.086,-.052,.046],[-.4,.025,-.072,.035],
  [-.471,-.032,-.092,.024],[-.51,-.059,-.091,.013]]
function section(x){
  let i=0
  while(i<contours.length-2&&x<contours[i+1][0])i++
  const a=contours[max(i-1,0)],b=contours[i],c=contours[i+1],d=contours[min(contours.length-1,i+2)]
  const t=clamp((x-b[0])/(c[0]-b[0]))
  const curve=j=>b[j]+t*.5*(c[j]-a[j]+t*(2*a[j]-5*b[j]+4*c[j]-d[j]+t*(3*(b[j]-c[j])+d[j]-a[j])))
  const hi=curve(1),lo=curve(2)
  return {y:(hi+lo)/2,h:(hi-lo)/2,r:curve(3)}
}
const seams=[.309,-.052,-.121,-.198,-.268,-.335,-.397,-.48]
const pearl='#aadcf0',ice='#7acdf6',blue='#206dbe',ink='#153a75'
function carapace(g,j,k,tint){
  const front=seams[k],back=seams[k+1]
  function point(u,v){
    const phi=tau*u,skirt=max(0,-cos(phi)),flank=sin(phi)**2
    const lobe=flank*(.56+.44*skirt)
    const head=k===0
    const leading=head?-.022*flank-.035*skirt:.008-lobe*.013
    const trailing=-.005-lobe*(k===2?.041:.023)+skirt*.013
    const x=mix(front+leading,back+trailing,v)
    const {y,h,r}=section(x)
    const flare=(head?.002:.004)*sin(v*pi*.86)+.003*max(0,(v-.83)/.17)
    const width=r+flare
    const lip=head?.013:.015*(1-(k/7)**2)
    return new V(x,y+(h+flare)*cos(phi)-lip*lobe*skirt*sin(pi*v),
      sin(phi)*width*(1+.12*skirt))
  }
  g.surface(64,k===0?55:19,(u,v)=>{
    const p=point(u,v)
    const below=clamp(-cos(u*tau)+.04),dome=clamp(cos(u*tau))
    const color=rgb(tint).lerp(rgb(ice),.6*below+.1*dome)
    color.lerp(rgb(ink),.4*max(0,(.19-v)/.19))
    color.lerp(rgb(pearl),.5*max(0,(v-.93)/.07))
    return [p,color,j,u,v,9]
  },true,true)
  // A thin rolled edge wrapping each shield, with a clear overlap behind it.
  for(const s of [-1,1]){
    const path=[]
    for(let i=0;i<17;i++)path.push(point(s*(.012+.426*i/16),.998))
    g.sweep(path,()=>j,v=>(k?.00175:.0021)*(.5+.5*sin(v*pi)),ice,10,26,6)
    if(!k){
      const edge=[]
      for(let i=0;i<22;i++)edge.push(point(s*(.317+.055*sin(pi*i/21)),.077+.895*i/21))
      g.sweep(edge,()=>j,v=>.0019*(.44+sin(v*pi)),ice,10,32,8)
    }
  }
}
function blade(g,b,start,end,side,width,tilt,kind=13){
  const axis=end.clone().sub(start).normalize(),perp=new V(axis.z,tilt,-axis.x).normalize()
  const color=rgb(blue)
  g.surface(26,28,(u,v)=>{
    const w=2*u-1
    const flare=(.26+.84*v**.57)*sin(pi*v)**.44
    const p=start.clone().lerp(end,v).addScaledVector(perp,w*width*flare)
    p.y+=sin(pi*v)*(.009+.004*(1-w*w))+.0014*sin(w*22+v)*flare
    p.z+=side*.006*sin(pi*v)
    const rim=clamp((abs(w)-.74)*3.9)+.38*clamp((v-.82)*6)
    const c=color.clone().lerp(rgb(ice),clamp(.24*v+rim*.59))
    return [p,c,b,u,v,kind]
  })
}

export function prawn(rig,g,base,tint){
  const abdomen=[],eyes=[],feelers=[],fans=[],hands=[]
  let parent=base
  for(let i=1;i<7;i++){
    const x=seams[i],origin=new V(x,section(x).y,0)
    parent=rig.joint('腹节 '+i,origin,parent);abdomen.push(parent)
  }
  // Slim underlying tissue closes the gaps even on the outside of a turn.
  g.surface(36,84,(u,v)=>{
    const x=mix(.298,-.505,v),phi=u*tau
    const {y,h,r}=section(x)
    let k=0
    while(k<6&&x<seams[k+1])k++
    const a=k?abdomen[k-1]:base
    const joint=k===6?a:[a,abdomen[k],clamp(.5+(seams[k+1]-x)*24)]
    const p=new V(x,y+h*.89*cos(phi),r*.87*sin(phi))
    const color=rgb(ink).lerp(rgb('#5193ba'),clamp(.58-.52*cos(phi)))
    return [p,color,joint,u,v,14]
  },true,true)
  // Narrow, denticulate rostrum, with the eye stalks below it.
  const arch=x=>.097+.86*(x-.269)**2
  g.surface(18,34,(u,v)=>{
    const x=mix(.147,.42,v),a=u*tau,w=1-v**1.18
    const p=new V(x,arch(x)+(.0011+.021*w)*cos(a),(.0006+.012*w)*sin(a))
    return [p,rgb(blue).lerp(rgb(ice),.65*v),base,u,v,10]
  },true)
  for(let i=0;i<10;i++){
    const x=.217+.0198*i,y=arch(x)+.020*(1-((x-.147)/.273)**1.18)
    const p=new V(x,y,0),q=new V(x+.014,y+.010-.00035*i,0)
    g.segment(base,p,q,.0049,.00025,ice,10,5,8,.01,.58)
  }
  for(const s of [-1,1]){
    const p=new V(.236,.065,.037*s),q=new V(.268,.086,.061*s)
    const eye=rig.joint('复眼柄',p,base);eyes.push(eye)
    g.segment(eye,p,q,.013,.017,blue,11,10,16)
    g.oval(eye,q,[.0215,.0205,.0186],'#08132a',1,32,18)
    const scape=new V(.252,.033,.036*s),tip=new V(.381,.033,.066*s)
    blade(g,base,scape,tip,s,.016,s*.46)
    g.segment(base,scape,tip,.009,.0023,ice,10,12,10)
    for(let i=0;i<3;i++){
      const line=[],ids=[],root=new V(.267,.043-.011*i,(.021+.012*i)*s)
      const stalk=root.clone().add(new V(.087-.009*i,.007+i*.004,.02*s))
      g.segment(base,root,stalk,.008-i*.001,.0035,blue,11)
      for(let j=0;j<10;j++){
        const v=j/9
        const reach=[.72,.39,.27][i],bend=[.16,.09,.04][i],dy=[.035,.188,-.109][i]
        const pos=stalk.clone().add(new V(reach*(v+.095*sin(pi*v)),
          dy*v+bend*sin(v*pi*.91),s*((.118+.12*i)*v+.073*sin(pi*v))))
        line.push(pos)
        ids.push(rig.joint('触须 '+(i+1)+' · '+j,pos,j?ids[j-1]:base))
      }
      g.sweep(line,v=>blend(ids[0],ids.length,v),v=>.00043+.00247*(1-v)**1.36,
        (u,v)=>rgb(v<.062?blue:i===2?ice:'#cbecfa'),12,64,8)
      feelers.push({ids,side:s,i})
    }
    // A small feeding pair sweeps detritus into the brush-like maxillipeds.
    const a=new V(.191,-.017,.026*s),elbow=new V(.131,-.073,.056*s)
    const wrist=new V(.298,-.081,.061*s),end=new V(.353,-.121,.063*s)
    const upper=rig.joint('螯足长节',a,base),lower=rig.joint('螯足腕节',elbow,upper)
    const chela=rig.joint('螯掌',wrist,lower),pinch=rig.joint('螯指',end,chela)
    hands.push({s,upper,lower,chela,pinch,tip:new V(.029,-.0175,s*.004),fixed:new V(.084,-.057,s*.004)})
    g.segment(upper,a,elbow,.009,.006,blue,11)
    g.segment(lower,elbow,wrist,.006,.0037,ice,11,14,10)
    g.segment(chela,wrist,end,.005,.0064,blue,11,8,11,.33)
    for(const d of [-1,1]){
      const root=d<0?chela:pinch
      const claw=[end,end.clone().add(new V(.014,-.006+d*.006,s*.003)),end.clone().add(new V(.029,-.016+d*.0014,s*.004))]
      g.sweep(claw,()=>root,v=>.004*(1-.89*v),pearl,10,10,7)
    }
    for(let i=0;i<4;i++){
      const a=new V(.209+.01*i,-.002,.016*s)
      const m=new V(.245+i*.006,-.047,.023*s),q=new V(.288+i*.014,-.037+i*.004,.031*s)
      const brush=rig.joint('颚足刷毛',a,base)
      hands.push({s,brush,i})
      g.sweep([a,m,q],()=>brush,v=>.005*(1-v*.92),ice,11,15,7)
      for(let k=0;k<6;k++){
        const j=m.clone().lerp(q,k/6)
        g.segment(brush,j,j.clone().add(new V(.007,-.017,.005*s)),.0013,.00024,pearl,12,2,5)
      }
    }
  }
  // Bilateral exopods and endopods flank a narrower central telson.
  for(let i=-2;i<=2;i++){
    const s=Math.sign(i),a=abs(i)
    const origin=new V(-.459,-.06,i*.0075)
    const fin=rig.joint(i?'尾肢 '+i:'尾节',origin,parent)
    const dest=new V([-.642,-.624,-.588][a],[-.103,-.113,-.092][a],[0,.055,.107][a]*s)
    fans.push({fin,i,tip:dest.clone().sub(origin)})
    blade(g,fin,origin,dest,s,[.027,.037,.043][a],s*(a===2?.79:.29))
    g.sweep([origin,origin.clone().lerp(dest,.43).add(new V(0,.012,.006*s)),dest],
      ()=>fin,v=>.0043*(1-.83*v),ice,10,18,8)
  }
  for(let k=0;k<seams.length-1;k++)carapace(g,k===0?base:abdomen[k-1],k,tint)
  return {abdomen,eyes,feelers,fans,hands}
}

export function pleopods(rig,g,info){
  const paddles=[]
  for(let i=0;i<5;i++)for(const side of [-1,1]){
    const x=seams[i+1]-.027,{y,h,r}=section(x)
    const p=new V(x,y-.65*h,side*.43*r)
    const b=rig.joint('腹足 '+(i+1),p,info.abdomen[i])
    const len=.102-.009*i
    paddles.push({b,i,side,tip:new V(-.055,-len-.004,side*.018)})
    const joint=p.clone().add(new V(-.007,-len*.37,side*.004))
    g.segment(b,p,joint,.0076,.0051,blue,11,7,9)
    for(const d of [-1,1]){
      const tip=p.clone().add(new V(-.044-.006*d,-len,side*.004+d*.014))
      const q=joint.clone().lerp(tip,.5).add(new V(.003,0,d*.003))
      g.surface(12,14,(u,v)=>{
        const w=(2*u-1)*.011*sin(pi*v)**.74
        const pt=joint.clone().lerp(tip,v).add(new V(w+.002*sin(pi*v),-.56*w,d*.33*w))
        return [pt,rgb(blue).lerp(rgb(ice),v*.8),b,u,v,13]
      })
      g.sweep([joint,q,tip],()=>b,v=>.0034*(1-.83*v),ice,10,10,6)
      for(let k=0;k<9;k++){
        const j=joint.clone().lerp(tip,.27+.076*k)
        g.segment(b,j,j.clone().add(new V(-.018,-.003-.001*k,d*.003)),.00093,.00017,pearl,12,2,5)
      }
    }
  }
  return paddles
}
