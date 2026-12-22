import {Eddies} from './eddies.js'
// One length unit is 16 cm. MAC velocities live on the lower face of each cell.
const nx=42, ny=19, nz=26, X=nx+2, Z=X*(ny+2), N=Z*(nz+2)
const dx=20/nx,dy=9/ny,dz=12/nz, strides=[1,X,Z], inv=[1/dx,1/dy,1/dz]
const field=()=>new Float32Array(N)
const rx=1/dx,ry=1/dy,rz=1/dz
function interpolate(a,x,y,z){
  x=Math.max(0,Math.min(nx+.999,x)); y=Math.max(0,Math.min(ny+.999,y)); z=Math.max(0,Math.min(nz+.999,z))
  const i=x|0,j=y|0,k=z|0,n=i+j*X+k*Z
  x-=i;y-=j;z-=k
  return (1-z)*((1-y)*((1-x)*a[n]+x*a[n+1])+y*((1-x)*a[n+X]+x*a[n+X+1]))+
    z*((1-y)*((1-x)*a[n+Z]+x*a[n+Z+1])+y*((1-x)*a[n+Z+X]+x*a[n+Z+X+1]))
}
export class Water {
  constructor(reefs=[]){
    this.eddies=new Eddies()
    this.v=[field(),field(),field()]
    this.tmp=[field(),field(),field()]
    this.open=[field(),field(),field()]
    this.cells=[];this.pumps=[];this.surge=field();this.cross=field();this.power=1; this.t=0; this.precision=1
    const fluid=field()
    for(let k=1;k<=nz;k++)for(let j=1;j<=ny;j++)for(let i=1;i<=nx;i++){
      const n=i+X*j+Z*k,x=(i-.5)*dx-10,y=(j-.5)*dy,z=(k-.5)*dz-9
      if(reefs.some(([a,b,c,r,h,d])=>((x-a)/r)**2+((y-b)/h)**2+((z-c)/d)**2<.94))continue
      this.cells.push(n); fluid[n]=1
      // Oscillating pressure forcing from the wave box. Opposed return layer below the surface.
      this.surge[n]=Math.cos(x*.157)*Math.cos(y*.349)*(.74+.26*Math.cos((z-1.6)*1.3))
      this.cross[n]=Math.sin(x*.72)*Math.cos(z*.52)*Math.cos(y*.349)
      if(Math.abs(x)>8.45&&y>4&&y<8.6)this.pumps.push([n,Math.sign(x),y,z])
    }
    this.cells=new Uint16Array(this.cells)
    this.weights=field()
    this.x=new Uint8Array(N);this.y=new Uint8Array(N);this.z=new Uint8Array(N)
    for(const n of this.cells){
      this.x[n]=n%X;this.y[n]=(n%Z/X)|0;this.z[n]=(n/Z)|0
      let sum=0
      for(let d=0;d<3;d++){
        this.open[d][n]=fluid[n-strides[d]]
        sum+=(fluid[n-strides[d]]+fluid[n+strides[d]])*inv[d]**2
      }
      this.weights[n]=sum?1.77/sum:0
    }
  }
  // Pack the centre velocity, not a single MAC face, for polyp drag on the GPU.
  currentTexture(){
    const pixels=new Uint8Array(nx*ny*nz*4)
    const encode=v=>Math.min(255,Math.max(0,128+Math.round(54*v)))
    const update=()=>{
      const [u,v,w]=this.v
      let i=0
      for(let k=1;k<=nz;k++)for(let j=1;j<=ny;j++)for(let x=1;x<=nx;x++){
        const n=x+j*X+k*Z
        pixels[i++]=encode((u[n]+u[n+1])*.5)
        pixels[i++]=encode((v[n]+v[n+X])*.5)
        pixels[i++]=encode((w[n]+w[n+Z])*.5)
        pixels[i++]=255
      }
    }
    update()
    return {pixels,nx,ny,nz,update}
  }
  // Finite-size bodies use the grid average. Thin tissues, drifting
  // particles and streamlines see the same continuous sub-cell rotation.
  sample(p,out,detail=0){
    const x=(p.x+10)/dx+.5,y=p.y/dy+.5,z=(p.z+9)/dz+.5
    out.set(interpolate(this.v[0],x+.5,y,z),interpolate(this.v[1],x,y+.5,z),interpolate(this.v[2],x,y,z+.5))
    return detail?this.eddies.add(p,out,detail):out
  }
  kick(p,v,r){
    const x=(p.x+10)/dx+.5,y=p.y/dy+.5,z=(p.z+9)/dz+.5, R=r*2.15
    for(let k=Math.max(1,Math.floor(z-R/dz));k<=Math.min(nz,z+R/dz+1);k++)
    for(let j=Math.max(1,Math.floor(y-R/dy));j<=Math.min(ny,y+R/dy+1);j++)
    for(let i=Math.max(1,Math.floor(x-R/dx));i<=Math.min(nx,x+R/dx+1);i++){
      const n=i+j*X+k*Z
      for(let d=0;d<3;d++)if(this.open[d][n]){
        let a=((i-x-(d===0?.5:0))*dx)**2+((j-y-(d===1?.5:0))*dy)**2+((k-z-(d===2?.5:0))*dz)**2
        this.v[d][n]+=(d===0?v.x:d===1?v.y:v.z)*Math.exp(-a/(r*r))
      }
    }
  }
  divergence(){
    let s=0;const [u,v,w]=this.v
    for(const n of this.cells)s+=((u[n+1]-u[n])/dx+(v[n+X]-v[n])/dy+(w[n+Z]-w[n])/dz)**2
    return Math.sqrt(s/this.cells.length)
  }
  project(iter=12){
    const [u,v,w]=this.v,[a,b,c]=this.open,weights=this.weights,cells=this.cells
    for(let t=0;t<iter;t++)for(let m=0;m<cells.length;m++){
      const n=cells[m]
      const p=((u[n+1]-u[n])*rx+(v[n+X]-v[n])*ry+(w[n+Z]-w[n])*rz)*weights[n]
      const px=p*rx,py=p*ry,pz=p*rz
      u[n]+=px*a[n]; u[n+1]-=px*a[n+1]
      v[n]+=py*b[n]; v[n+X]-=py*b[n+X]
      w[n]+=pz*c[n]; w[n+Z]-=pz*c[n+Z]
    }
  }
  step(dt){
    const time=this.t+=dt,[u,v,w]=this.v
    this.eddies.update(time,dt)
    for(const [n,s,y,z] of this.pumps){
      let jet= Math.exp(-((y-6.7-s*.6*Math.cos(time*.8))**2+(z+s*1.25-Math.sin(time*1.5))**2)*.94)
      jet+=.53*Math.exp(-((y-5.8)**2+(z+6.2+s*.72*Math.sin(time*.83))**2)*.73)
      let f=jet*dt*4.5
      if(this.open[0][n])u[n]+=f*(-s*this.power*(2.5+s*1.6*Math.sin(time*.66))-u[n])
      if(this.open[1][n])v[n]+=f*(-.6*this.power-v[n])
      if(this.open[2][n])w[n]+=f*(s*this.power*.9-w[n])
    }
    const wave=dt*this.power*(1.12*Math.sin(time*1.63)+.46*Math.sin(time*.91))
    const across=dt*this.power*.61*Math.sin(time*1.29+.59)
    for(const n of this.cells){
      u[n]+=this.open[0][n]*this.surge[n]*wave
      w[n]+=this.open[2][n]*this.cross[n]*across
    }
    const damp=Math.exp(-.075*dt),nodes=this.cells,cx=this.x,cy=this.y,cz=this.z
    for(let d=0;d<3;d++){
      const dst=this.tmp[d], src=this.v[d],o=this.open[d]
      // On a staggered face one component is stored exactly. The other
      // two are the four adjacent faces at half-cell offsets.
      const stride=strides[d]
      for(let m=0;m<nodes.length;m++){
        const n=nodes[m]
        if(!o[n])continue
        const a=n-stride
        const x=cx[n]-dt*rx*(d===0?u[n]:.25*(u[n]+u[a]+u[n+1]+u[a+1]))
        const y=cy[n]-dt*ry*(d===1?v[n]:.25*(v[n]+v[a]+v[n+X]+v[a+X]))
        const z=cz[n]-dt*rz*(d===2?w[n]:.25*(w[n]+w[a]+w[n+Z]+w[a+Z]))
        dst[n]=damp*interpolate(src,x,y,z)+dt*.016*(src[n-1]+src[n+1]+src[n-X]+src[n+X]+src[n-Z]+src[n+Z]-6*src[n])
      }
    }
    const old=this.v;this.v=this.tmp;this.tmp=old;this.project([7,12,20][this.precision])
  }
}
