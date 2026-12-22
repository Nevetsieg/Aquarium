import {T,clamp,sin,cos,abs,min,max,sqrt} from './core.js'
const W=11,H=8,panels=8,N=W*H*panels
// Trigonometric offsets are fixed across a row. Evaluate the travelling
// phase once, then use angle addition for all eleven web rays.
const angles=Array.from({length:W},(_,i)=>{
  const r=i/(W-1)-.5
  return {r,sa:sin(7*r),ca:cos(7*r),sb:sin(-10*r)*.47,cb:cos(-10*r)*.47,sc:sin(-5.2*r),cc:cos(-5.2*r)}
})
// A fin stores out-of-plane bending, cross-ray shear and the projected
// shortening of its rays in body lengths on an elastic lattice.
// Boundary row 0 is pinned. Free borders have zero normal derivative. Adjacent rays
// are connected across the web, with stiffer fibres running from root to rim.
export class Membranes {
  constructor(kind){
    this.kind=kind
    this.displacement=new Float32Array(N)
    this.speed=new Float32Array(N)
    this.shear=new Float32Array(N)
    this.shearVelocity=new Float32Array(N)
    this.deformation=new Float32Array(N*4)
    this.texture=new T.DataTexture(this.deformation,W,H*panels,T.RGBAFormat,T.FloatType)
    this.texture.needsUpdate=true
    this.previous=0
    this.peak=0
  }
  step(dt,a,cross,current){
    const p=this.displacement,v=this.speed,phase=a.beat.value
    const s=this.shear,sv=this.shearVelocity,out=this.deformation
    const angular=a.angular[12],accel=clamp((angular-this.previous)/dt,-32,32)
    this.previous=angular
    let peak=0
    for(let k=0;k<panels;k++){
      if(k===7&&this.kind!==5)continue
      const caudal=k===0,paired=k===3||k===4,streamer=k===7
      const span=streamer?.53:caudal?.17:paired?.134:.093
      const stress=streamer?15:caudal?77:paired?62:94
      const wave=phase*(caudal?1:paired?1.27:.61)+k*1.72
      const fluid=cross*(caudal?.61:1)+current*.12
      const load=clamp(fluid,-1,1)*5.5+(caudal?-accel*.21-angular*1.6:paired?4*sin(wave):.76*a.turn)
      // Opposed edge loads fan the caudal rays out on the power stroke and
      // let them gather slightly in the glide. The large pennant has less tension.
      const fan=caudal?(.68*sin(wave*2+.3)+.98*a.burst+.43*abs(a.turn)-.77*a.glide):0
      const lift=clamp(current,-1.2,1.2)*(streamer?4.6:2.9)
      const flex=caudal?2.44:streamer?3.29:paired?1.77:1.16
      for(let j=1;j<H;j++){
        const w=j/(H-1),theta=wave-w*(streamer?5.7:2.8)
        const flutter=(.37+a.speed/a.size*.52+.48*abs(fluid))*(caudal?3.46:streamer?4.12:2.05)
        const osc=sin(theta),q=cos(theta)
        const sa=sin(theta*1.42+1.54*w),ca=cos(theta*1.42+1.54*w)
        const sb=sin(theta*2.15),cb=cos(theta*2.15),sc=sin(theta*.57),cc=cos(theta*.57)
        for(let i=0;i<W;i++){
          const idx=k*W*H+j*W+i,h=p[idx],b=angles[i],r=b.r
          const ray=p[idx-W]+(j===H-1?h:p[idx+W])-2*h
          const lateral=(i?p[idx-1]:h)+(i===W-1?h:p[idx+1])-2*h
          const wrinkle=sa*b.ca+ca*b.sa+sb*b.cb+cb*b.sb
          const force=load+flutter*(osc*(1-1.6*r*r)+q*r*1.62+.51*w*wrinkle)+r*a.turn*1.87
          const shear=s[idx]
          const along=s[idx-W]+(j===H-1?shear:s[idx+W])-2*shear
          const across=(i?s[idx-1]:shear)+(i===W-1?shear:s[idx+1])-2*shear
          const curl=flex*(.48*osc+q*r*1.57+.32*(sc*b.cc+cc*b.sc))
          const tangle=lift+curl-5.8*r*fan+.16*r*load-.07*v[idx]
          const tension=1-.39*w
          const friction=9.4-1.9*w
          sv[idx]+=dt*(along*621*tension+across*246-(stress+30)*shear-10.5*sv[idx]+tangle*w*w)
          v[idx]+=dt*(ray*565*tension+lateral*207-stress*h-friction*v[idx]+force*w*w)
        }
      }
      const segment=span/(H-1),limit=streamer?.166:caudal?.112:paired?.057:.049
      const rim=streamer?.049:caudal?.033:paired?.025:.017
      // Recover axial shortening by projecting the deformed ray segments.
      // Shared tangential motion cannot stretch a ray to create a wider tail.
      for(let j=1;j<H;j++){
        const w=j/(H-1)
        for(let i=0;i<W;i++){
          const idx=k*W*H+j*W+i,offset=idx*4
          p[idx]=clamp(p[idx]+dt*v[idx],-limit*w,limit*w)
          s[idx]=clamp(s[idx]+dt*sv[idx],-rim*w,rim*w)
          // Project the two in-plane offsets into a disc. This guarantees
          // that a ray still has real axial length after an abrupt reversal.
          const a0=p[idx]-p[idx-W],b0=s[idx]-s[idx-W]
          const len2=a0*a0+b0*b0
          if(len2>segment*segment*.79){
            const shrink=segment*sqrt(.79/len2)
            p[idx]=p[idx-W]+a0*shrink;s[idx]=s[idx-W]+b0*shrink
            v[idx]*=.78;sv[idx]*=.78
          }
          const dz=p[idx]-p[idx-W],dy=s[idx]-s[idx-W]
          const loss=segment-sqrt(max(.18*segment*segment,segment*segment-dz*dz-dy*dy))
          out[offset]=p[idx]
          out[offset+1]=s[idx]
          out[offset+2]=out[offset-4*W+2]+loss
          peak=max(peak,abs(p[idx]))
        }
      }
    }
    this.peak=peak;this.texture.needsUpdate=true
  }
}
export const finVertex=`
  if(detail.x>=0.){
    vec2 node=clamp(detail.yz,0.,1.)*vec2(10.,7.);
    ivec2 ij=ivec2(min(floor(node),vec2(9.,6.)));
    vec2 f=node-vec2(ij);
    ij.y+=int(detail.x)*8;
    vec3 warp=mix(mix(texelFetch(sheet,ij,0).rgb,texelFetch(sheet,ij+ivec2(1,0),0).rgb,f.x),
                  mix(texelFetch(sheet,ij+ivec2(0,1),0).rgb,texelFetch(sheet,ij+ivec2(1,1),0).rgb,f.x),f.y);
    float side=detail.x==4.||detail.x==6.?-1.:1.;
    p.z+=side*warp.x;
    if(detail.x==1.||detail.x==2.){
      p.x+=warp.y;
      p.y+=(detail.x==1.?-1.:1.)*warp.z;
    }else{
      p.x+=warp.z;
      p.y+=warp.y;
      if(detail.x==3.||detail.x==4.)p.y+=.31*warp.x;
      if(detail.x==7.)p.y+=.48*warp.x;
    }
  }`
