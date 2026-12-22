// Sub-grid rotational motion transported by the tank circulation. Each
// compact kernel has the form cross(axis,r)*f(dot(r,r)): its divergence
// vanishes and both velocity and shear decay smoothly at the outer edge.
const n=16, mask=n-1, stride=6
const wrap=(x,y,z)=>((x&mask)+n*((y&mask)+n*(z&mask)))*stride
export class Eddies {
  constructor(){
    this.field=new Float32Array(n**3*stride)
    this.spin=new Float32Array(n**3*8)
    this.x=this.y=this.z=0
    this.rings=[]
    let seed=91055
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    for(let i=0,v=0;i<this.field.length;i+=stride,v+=8){
      for(let j=0;j<3;j++)this.field[i+j]=.2*random()-.1
      const a=random()*6.2832,c=Math.cos(a),s=Math.sin(a),z=2*random()-1
      const r=Math.sqrt(1-z*z)
      this.spin.set([c*r,s*r,z,-s,c,0,random()*6.2832,.72+1.12*random()],v)
    }
    this.update(0,0)
  }
  shed(p,axis,r,velocity){
    this.rings.push({p:p.clone(),axis:axis.clone(),drift:velocity.clone().multiplyScalar(.36),r,age:0})
  }
  update(time,dt){
    for(let i=this.rings.length-1;i>=0;i--){
      const ring=this.rings[i]
      ring.age+=dt
      if(ring.age>4.5){this.rings.splice(i,1);continue}
      ring.p.addScaledVector(ring.axis,-dt*ring.r*1.73).addScaledVector(ring.drift,dt)
      const R=ring.r*(.77+.22*ring.age),core=ring.r*(.58+.21*ring.age)
      ring.R2=R*R
      ring.a2=core*core
      ring.range2=(R+2.55*core)**2
      ring.gain=.24*Math.min(1,ring.age*4)*Math.exp(-ring.age*.67)
    }
    const data=this.field,spin=this.spin
    // Tide reversal sweeps the fine structure back across the reef.
    this.x+=dt*(.194*Math.cos(1.63*time)+.084*Math.cos(.91*time))
    this.y+=dt*(.038+.037*Math.sin(.84*time))
    this.z+=dt*(.089*Math.cos(1.29*time+.59)-.018)
    for(let i=3,v=0;i<data.length;i+=stride,v+=8){
      const theta=spin[v+6]+time*spin[v+7]
      const c=Math.cos(theta),s=Math.sin(theta)
      data[i]=spin[v]*c+spin[v+3]*s
      data[i+1]=spin[v+1]*c+spin[v+4]*s
      data[i+2]=spin[v+2]*c+spin[v+5]*s
    }
  }
  octave(x,y,z,out,gain){
    const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z),f=this.field
    let u=0,v=0,w=0
    // Support radius .90 plus center jitter .10 reaches one cell.
    for(let i=a;i<=a+1;i++)for(let j=b;j<=b+1;j++)for(let k=c;k<=c+1;k++){
      const n=wrap(i,j,k)
      const dx=x-i-f[n],dy=y-j-f[n+1],dz=z-k-f[n+2]
      const weight=1-(dx*dx+dy*dy+dz*dz)/.81
      if(weight<=0)continue
      const q=weight*weight*weight
      u+=q*(f[n+4]*dz-f[n+5]*dy)
      v+=q*(f[n+5]*dx-f[n+3]*dz)
      w+=q*(f[n+3]*dy-f[n+4]*dx)
    }
    out.x+=gain*u;out.y+=gain*v;out.z+=gain*w
  }
  add(p,out,amount){
    const speed=Math.sqrt(out.x*out.x+out.y*out.y+out.z*out.z)
    if(speed<1e-6&&!this.rings.length)return out
    // Local kinetic energy and a wall envelope keep the fine flow quiet
    // in the rock, at the glass and when the main circulation comes to rest.
    const wall=Math.min(1,(10-Math.abs(p.x))*5,(6-Math.abs(p.z+3))*5,(4.5-Math.abs(p.y-4.5))*5)
    if(wall<=0)return out
    // Each pulse rolls a vortex ring off the skirt. The curl of an
    // axisymmetric Gaussian vector potential gives both radial outflow and
    // axial return flow. Suspended grains sample this exact same wake.
    for(const ring of this.rings){
      const x=p.x-ring.p.x,y=p.y-ring.p.y,z=p.z-ring.p.z
      const d2=x*x+y*y+z*z
      if(!ring.age||d2>ring.range2)continue
      const n=ring.axis,h=x*n.x+y*n.y+z*n.z
      const radial2=d2-h*h,diff=radial2-ring.R2
      const k=amount*wall*ring.gain*Math.exp(-(diff*diff/(4*ring.R2)+h*h)/ring.a2)
      const radial=-2*k*h/ring.a2
      const axial=k*(radial2*diff/(ring.R2*ring.a2)-2)-h*radial
      out.x+=n.x*axial+x*radial
      out.y+=n.y*axial+y*radial
      out.z+=n.z*axial+z*radial
    }
    const strength=amount*wall*speed/(.18+speed)
    // Peak swirl diameters of 5.2 cm and 2.8 cm. Offset lattices keep
    // nearby filaments in phase while allowing opposing motion one clump away.
    this.octave((p.x-this.x)/.48,(p.y-this.y)/.48,(p.z-this.z)/.48,out,2.1*strength)
    this.octave((p.x-this.x*.58)/.26+7,(p.y-this.y*.72)/.26+3,(p.z-this.z*.77)/.26-5,out,1.15*strength)
    return out
  }
}
