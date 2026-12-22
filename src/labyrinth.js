import {T} from './core.js'
// Periodic two-species Gray-Scott pattern. Only built once, shared by all brain corals.
export function labyrinth(){
  const W=192,N=W*W
  let a=new Float32Array(N).fill(1),b=new Float32Array(N),aa=a.slice(),bb=b.slice()
  let seed=812
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let j=0;j<170;j++){
    const x=rnd()*W|0,y=rnd()*W|0
    for(let i=-3;i<=3;i++)for(let k=-3;k<=3;k++){
      const n=(x+i+W)%W+(y+k+W)%W*W
      a[n]=.38+rnd()*.12;b[n]=.27+rnd()*.1
    }
  }
  for(let step=0;step<890;step++){
    for(let y=0;y<W;y++){
      const up=y? -W:N-W,down=y===W-1?W-N:W
      for(let x=0,n=y*W;x<W;x++,n++){
        const l=x?n-1:n+W-1,r=x===W-1?n-W+1:n+1
        const u=a[n],v=b[n],react=u*v*v
        aa[n]=u+.152*(a[l]+a[r]+a[n+up]+a[n+down]-4*u)-react+.053*(1-u)
        bb[n]=v+.075*(b[l]+b[r]+b[n+up]+b[n+down]-4*v)+react-.115*v
      }
    }
    const p=a,q=b;a=aa;b=bb;aa=p;bb=q
  }
  const bytes=new Uint8Array(N)
  for(let i=0;i<N;i++)bytes[i]=Math.min(255,b[i]*735)
  const tex=new T.DataTexture(bytes,W,W,T.RedFormat)
  tex.magFilter=tex.minFilter=T.LinearFilter;tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.needsUpdate=true
  return tex
}
