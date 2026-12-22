import {T} from '../src/core.js'

// Retain the eight strongest spatial modes of the live fin lattice, so a GLB
// player can replay their motion without the simulation's runtime vertex shader.
// No mean subtraction: all morphs at zero give the actual neutral bind pose.
function reduce(frames){
  const n=frames.length,width=frames[0].length
  const cov=Array.from({length:n},()=>new Float64Array(n))
  let total=0,kept=0
  for(let i=0;i<n;i++){
    const a=frames[i]
    for(let j=0;j<=i;j++){
      const b=frames[j]
      let sum=0
      for(let m=0;m<width;m++)sum+=a[m]*b[m]
      cov[i][j]=cov[j][i]=sum
    }
    total+=cov[i][i]
  }
  const weights=[],shapes=[]
  for(let k=0;k<8;k++){
    const u=Float64Array.from({length:n},(_,i)=>Math.cos((i+.54)*(k+.31)*.27))
    const v=new Float64Array(n)
    for(let t=0;t<45;t++){
      let norm=0
      for(let i=0;i<n;i++){
        let dot=0
        for(let j=0;j<n;j++)dot+=cov[i][j]*u[j]
        v[i]=dot;norm+=dot*dot
      }
      norm=Math.sqrt(norm)||1
      for(let i=0;i<n;i++)u[i]=v[i]/norm
    }
    const mode=new Float64Array(width)
    for(let i=0;i<n;i++){
      const a=frames[i],w=u[i]
      for(let m=0;m<width;m++)mode[m]+=a[m]*w
    }
    const eigen=mode.reduce((s,x)=>s+x*x,0)
    if(eigen<1e-11)break
    kept+=eigen
    for(let i=0;i<n;i++)for(let j=0;j<n;j++)cov[i][j]-=eigen*u[i]*u[j]
    const scale=Math.max(...u.map(Math.abs))
    weights.push(u.map(x=>x/scale))
    shapes.push(mode.map(x=>x*scale))
  }
  const timeMajor=new Float32Array(n*weights.length)
  weights.forEach((v,j)=>v.forEach((x,i)=>timeMajor[i*weights.length+j]=x))
  return {shapes,timeMajor,energy:kept/total}
}
function displacement(g,grid,unit){
  const d=g.attributes.detail
  const attr=new T.BufferAttribute(new Float32Array(d.count*3),3)
  for(let j=0;j<d.count;j++){
    const id=d.getX(j),u=d.getY(j)*10,v=d.getZ(j)*7
    const ix=Math.min(9,Math.floor(u)),iy=Math.min(6,Math.floor(v))
    const tx=u-ix,ty=v-iy
    const start=4*((id*8+iy)*11+ix)
    const field=channel=>{
      const i=start+channel
      return (grid[i]*(1-tx)+grid[i+4]*tx)*(1-ty)+(grid[i+44]*(1-tx)+grid[i+48]*tx)*ty
    }
    const bend=field(0),shear=field(1),contract=field(2)
    const x=(id===1||id===2)?shear:contract
    const y=id===1?-contract:id===2?contract:shear+(id===3||id===4?.31:id===7?.48:0)*bend
    attr.setXYZ(j,unit*x,unit*y,unit*(id===4||id===6?-1:1)*bend)
  }
  return attr
}
export function bakeFin(g,samples,unit){
  const {shapes,timeMajor,energy}=reduce(samples)
  g.morphTargetsRelative=true
  g.morphAttributes.position=shapes.map((mode,i)=>{
    const attr=displacement(g,mode,unit)
    attr.name='Fin_'+(i+1)
    return attr
  })
  return {weights:timeMajor,energy}
}
