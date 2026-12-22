import {V,T,clamp} from './core.js'
// Linear gravity waves with reflecting ends, driven by vertical flux under the lid.
export class Waves{
  constructor(){
    const n=121*73
    this.height=new Float32Array(n)
    this.speed=new Float32Array(n)
    this.source=new Float32Array(n)
    this.texture=new T.DataTexture(this.height,121,73,T.RedFormat,T.FloatType)
    this.texture.needsUpdate=true
  }
  drive(water){
    const p=new V(),v=new V()
    let mean=0
    for(let j=0,n=0;j<=72;j++)for(let i=0;i<=120;i++,n++){
      water.sample(p.set(i/6-10,8.65,3-j/6),v)
      mean+=this.source[n]=clamp(v.y,-1.3,1.3)
    }
    mean/=this.source.length
    for(let i=0;i<this.source.length;i++)this.source[i]-=mean
  }
  step(dt){
    // c = 6.5 scene units/s. The 2D Courant number at 60 Hz is .65.
    const steps=Math.max(1,Math.ceil(dt*60-1e-8))
    for(let i=0;i<steps;i++)this.advance(dt/steps)
    this.texture.needsUpdate=true
  }
  advance(dt){
    const a=this.height,b=this.speed
    for(let j=0,n=0;j<=72;j++)for(let i=0;i<=120;i++,n++){
      const lap=a[i?n-1:n]+a[i<120?n+1:n]+a[j?n-121:n]+a[j<72?n+121:n]-4*a[n]
      b[n]+=dt*(1521*lap+3.1*this.source[n]-1.58*b[n])
    }
    for(let n=0;n<a.length;n++)a[n]+=dt*b[n]
  }
}
