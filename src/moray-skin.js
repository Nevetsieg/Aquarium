import {T,V,rgb,clamp,sin,cos,sqrt,mix,pi,tau,max,min,exp} from './core.js'
import {blend} from './rig.js'

// One continuous outer skin from the end of the tail to the two jaw tips.
// The median fin is a thin fold in the cross section, not another strip
// inside the body. The last ring is shared with both sides of the skull.
export function moraySkin(g,line,count,origin,jaw){
  const skull=count-1,cols=96,rows=276
  const at=(x,y,z)=>origin.clone().add(new V(x,y,z))
  const base=rgb('#ddc393')
  const sections=[],q=new T.Quaternion(),old=new V(1,0,0),dorsal=new V(0,1,0)
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x)}
  const mouthCorner=-.039
  const cheek=.175
  const axial=new V(1,0,0)
  // Parallel transport from the skull maintains a coherent top line
  // around the bends of the burrow, including nearly vertical sections.
  for(let j=rows;j>=0;j--){
    const w=j/rows
    const forward=line.getTangentAt(w).lerp(axial,smooth((w-.93)/.07)).normalize()
    q.setFromUnitVectors(old,forward)
    dorsal.applyQuaternion(q).addScaledVector(forward,-dorsal.dot(forward)).normalize()
    const side=new V().crossVectors(forward,dorsal).normalize()
    const neck=smooth((w-.916)/.084)
    const radius=.007+.169*(1-(1-w)**3.6)+.012*sin(pi*w)+.035*w**6
    const center=line.getPointAt(w).addScaledVector(dorsal,neck*mouthCorner)
    // Rise starts on the nape in front of the gill, reaches a low crest
    // and continues to the caudal fold. No paired fins on a moray.
    const fin=(.132+.045*sin(pi*w)+.009*sin(35*w))*smooth(w/.116)*smooth((.986-w)/.122)
    const anal=.07*smooth(w/.071)*smooth((.51-w)/.095)
    sections[j]={center,side,up:dorsal.clone(),r:mix(radius*.916,cheek,neck),
      high:mix(radius*1.04,.245,neck),low:mix(radius*.978,.157,neck),fin,anal}
    old.copy(forward)
  }
  // Denser rings at the two median folds, equal vertex counts on both jaws.
  function angle(i){
    const quadrant=Math.floor(i/24),raw=i%24
    const a=quadrant%2?24-raw:raw
    const f=a<19?a*(pi*.5-.133)/19:pi*.5-(24-a)*.133/5
    return (quadrant+(quadrant%2))*pi*.5+(quadrant%2?-f:f)
  }
  g.surface(cols,rows,(u,w,i,j)=>{
    const {center,side,up,r,high,low,fin,anal}=sections[j]
    const theta=angle(i),a=sin(theta),b=cos(theta)
    const fold=clamp((absNear(i)-19)/5)
    const height=fold**1.49*(a>0?fin:anal)
    const edge=height*(1+.013*cos(w*246)+.007*cos(w*430))
    const p=center.clone().addScaledVector(up,(a>=0?high:low)*a+Math.sign(a)*edge)
    p.addScaledVector(side,r*b+.17*height*sin(w*34.8+.41))
    const c=base.clone().multiplyScalar(.77+.23*w+.055*fold*fold)
    return [p,c,blend(0,count,w),u,w,6,height/.134]
  },true,true)
  function absNear(i){return 24-Math.abs(24-i%48)}
  // Weld the longitude seam by index. This also keeps normals continuous
  // across the side of the animal during the withdrawal animation.
  for(let k=0;k<g.idx.length;k++)if(g.idx[k]%(cols+1)===cols)g.idx[k]-=cols
  const join=rows*(cols+1)
  const length=low=>low?.395:.438
  const width=v=>cheek*(1-.417*v)*sqrt(max(.00014,1-v**4.8))
  const lineY=v=>mouthCorner+.018*sin(v*3.59)+.021*v*v-.008*exp(-((v-.12)**2)*34)
  function section(low,v){
    const sign=low?-1:1
    return {
      center:lineY(v)+sign*.012*smooth(v/.36),
      h:(low?.157:.245)*(1-(low?.49:.47)*v**1.37)*sqrt(max(.00007,1-v**4.6)),
      joint:low?[skull,jaw,smooth(v/.212)]:skull
    }
  }
  for(const low of [false,true]){
    const len=length(low),sign=low?-1:1,b=low?jaw:skull
    const start=g.p.length/3,first=g.idx.length
    g.surface(48,64,(u,v,i)=>{
      const theta=angle(i+(low?48:0)),s=sin(theta)
      const {center,h,joint}=section(low,v)
      const p=at(len*v,center+h*s,width(v)*cos(theta))
      return [p,base.clone().multiplyScalar(1-.117*v),joint,theta/tau,1+v*.061,6]
    },false,true)
    for(let i=first;i<g.idx.length;i++){
      const n=g.idx[i]-start
      if(n<49)g.idx[i]=join+(n+(low?48:0))%cols
    }
    // Inner palate and floor of mouth, with the same hinge weighting as the
    // outer lower lip. Lips taper into a single corner on either side.
    g.surface(32,64,(u,v)=>{
      const side=2*u-1,{joint,center}=section(low,v)
      const p=at(len*v,center+sign*.024*(1-side*side)*(1-v),width(v)*side)
      return [p,rgb(low?'#723835':'#48232b'),joint,u,v,8]
    },false,low)
    for(const side of [-1,1]){
      const lip=[]
      for(let j=0;j<=22;j++){
        const v=j/22
        lip.push(at(v*len,section(low,v).center,width(v)*side*.991))
      }
      g.sweep(lip,v=>section(low,v).joint,v=>.0011+.0052*sqrt(max(0,sin(v*pi))),'#98745a',2,58,9)
      for(let i=0;i<13;i++){
        const v=.226+.719*(i+.33)/13
        const tip=at(v*len,section(low,v).center+sign*.004,width(v)*side*.868)
        const fang=.012+.007*(i%3===0?1:0)+.017*smooth((v-.67)/.19)
        g.segment(b,tip,tip.clone().add(new V(-.009,-sign*fang,-side*.006)),.0052,.00052,'#f1e4c6',2,6,9)
      }
    }
  }
  // Soft commissures close the back of the gape while leaving the teeth
  // exposed. The jaw weight increases continuously across the cheek.
  for(const side of [-1,1]){
    g.surface(36,15,(u,v)=>{
      const x=u*(.142-.044*sin(v*pi))
      const ua=x/length(false),la=x/length(true)
      const upper=section(false,ua),lower=section(true,la)
      const open=sin(v*pi)
      const z=mix(width(ua),width(la),v)-.003-.035*open*u
      const y=mix(upper.center+.009,lower.center-.009,v)
      const tint=rgb('#865642').lerp(rgb('#321922'),.8*u*open)
      return [at(x,y,side*z),tint,[skull,jaw,v*lower.joint[2]],u,v,8]
    },false,side>0)
    const v=.41,s=.506
    const eye=at(.438*v,section(false,v).center+section(false,v).h*s,side*width(v)*sqrt(1-s*s))
    g.oval(skull,eye,[.044,.039,.012],'#674f38',6,32,18)
    g.oval(skull,eye.clone().add(new V(.001,.002,.008*side)),[.030,.029,.018],'#ab865a',7,32,18)
    g.oval(skull,eye.clone().add(new V(.006,.003,.022*side)),[.018,.019,.012],'#0c0907',1,27,17)
    const nose=at(.399,.066,side*.048)
    const rim=nose.clone().add(new V(.037,.036,side*.012))
    g.segment(skull,nose,rim,.014,.009,'#bba46f',6)
    g.oval(skull,rim,[.006,.006,.007],'#281d10',8)
    const i=Math.round(rows*.949),sec=sections[i]
    const vent=sec.center.clone().addScaledVector(sec.side,sec.r*side).addScaledVector(sec.up,-.012)
    const hinge=blend(0,count,i/rows)
    g.oval(hinge,vent,[.016,.036,.009],'#39251e',8,30,18,(p,u,v,c)=>{
      p.x+=.014*sin(v*pi)-.009*v
      return c
    })
    g.oval(hinge,vent.clone().addScaledVector(sec.side,side*.006),[.008,.029,.005],'#130e10',8,26,18,(p,u,v,c)=>{
      p.x+=.013*sin(v*pi)-.009*v
      return c
    })
  }
}
