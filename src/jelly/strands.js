import {T,V,rgb,clamp,sin,cos,tau,pi} from '../core.js'
import {Skin,blend} from '../rig.js'
import {robe,attach} from './skin.js'

const down=new V(0,-1,0)
const q=new V(),v=new V(),anchor=new V(),flow=new V(),outward=new V()
const cursor=new V(),old=new V(),axis=new V(),tangent=new V(),prevAxis=new V()
const inverse=new T.Quaternion(),turn=new T.Quaternion(),orientation=new T.Quaternion()

// The bind pose runs vertically below the rim. Each tube, including the
// corrugated oral ribbons, interpolates the actual motion of adjacent bones.
export function strands(rig,hood,radius,phase){
  const cords=[],frills=new Skin(),silks=new Skin()
  function grow(a,index,oral){
    const count=oral?26:34
    const base=hood.anchor(a,oral),first=rig.bones.length
    const size=oral?2.54+.43*sin(index*3.71+phase):
      3.66+.98*cos(2.4*index+phase)+.47*sin(5.41*index+.81)
    const len=size/count,points=[]
    for(let i=0;i<=count;i++){
      const origin=base.clone();origin.y-=i*len
      const id=rig.joint((oral?'口腕':'触丝')+index+'_'+i,origin)
      points.push({p:new V(),prev:new V(),bone:rig.bones[id]})
    }
    const tone=rgb('#c7e9ff').multiplyScalar(.78+.18*cos(a*3+phase))
    const shape=oral?frills:silks
    shape.surface(oral?24:11,count*(oral?9:3),(u,t)=>{
      const phi=u*tau
      const alpha=oral?a+.66*cos(t*5+phase)+t*7.9:a
      const w=oral?(.117+.167*sin(pi*t)**.54)*(1-.88*t**5):
        (.013+.02*(.5+.5*cos(index*7.28)))*(.22+.89*(1-t)**.61)*(1+.078*sin(34*t+index)+.03*cos(193*t))
      const edge=cos(phi)
      const crease=sin(t*83+a+2.6*edge+sin(28*t+a))*.64+.28*sin(179*t+edge*2)+.18*cos(t*341+edge*3)
      const fold=oral?crease*w*edge**4:0
      const x=w*edge+fold*.18
      const z=oral?w*(.17*sin(phi)+.23*sin(edge*5+t*18+a))+.48*fold:w*sin(phi)
      const p=new V(base.x+cos(alpha)*x-sin(alpha)*z,base.y-t*size+.15*fold,base.z+cos(alpha)*z+sin(alpha)*x)
      return [p,tone,blend(first,count+1,t),u,t]
    },true)
    cords.push({points,base,a,oral,len:len*radius,count})
  }
  for(let i=0;i<16;i++)grow((i+.5)*tau/16,i,false)
  for(let i=0;i<4;i++)grow((i+.5)*tau/4,i,true)

  function build(){
    const arms=attach(rig,frills,robe(true),'水母褶边口腕',4)
    const threads=attach(rig,silks,robe(false),'水母边缘触丝',5)
    for(const mesh of [threads,arms])mesh.boundingSphere.radius+=2
    const detail=frills.distances(arms),detail2=silks.distances(threads)
    return px=>{detail(px);detail2(px)}
  }
  function pin(cord){
    const ring=cord.oral?hood.throat:hood.edge
    return anchor.copy(cord.base).multiply(ring.scale).add(ring.position)
      .multiplyScalar(radius).applyQuaternion(rig.root.quaternion).add(rig.root.position)
  }
  function seed(){
    for(const cord of cords){
      const {points,a,count,len}=cord
      pin(cord)
      for(let j=0;j<=count;j++){
        const point=points[j],u=j/count
        if(!j)point.p.copy(anchor)
        else{
          q.set(.25*sin(a*3.2+phase+5*u)+.37*cos(phase)+.22*cos(a)*(1-u),
            -1,.24*cos(1.43*a+phase+4.4*u)+.16*sin(a)*(1-u))
          point.p.copy(points[j-1].p).addScaledVector(q.normalize(),len)
        }
        point.prev.copy(point.p)
      }
    }
  }
  function move(water,dt,beat){
    const iterations=[4,6,9][water.precision??1]
    for(const cord of cords){
      const {points,count,len,oral,a}=cord
      const drag=1-Math.exp(-dt*(oral?3.55:4.72))
      const weight=(oral?.48:.322)*Math.sqrt(radius/.4)
      outward.set(cos(a),0,sin(a)).applyQuaternion(rig.root.quaternion)
      points[0].p.copy(pin(cord))
      for(let j=1;j<=count;j++){
        const {p,prev}=points[j],u=j/count
        water.sample(p,flow,oral?1.08:1.32)
        flow.clampLength(0,.94).multiplyScalar(oral?.65:.85)
        // The fluid expelled under the umbrella pulls the roots down
        // and spreads the outer filaments on a travelling pulse.
        const pulse=beat(Math.max(0,u)*.42)
        flow.y=flow.y*.61-weight-.34*pulse*(1-u)
        // Glass boundary layer. Dissipate outward drift before contact.
        flow.z-=3.9*Math.max(0,p.z-2.56)
        flow.x-=3.9*Math.sign(p.x)*Math.max(0,Math.abs(p.x)-9.52)
        flow.addScaledVector(outward,(oral?.14:.18)*(1-u)**2*(.47+1.6*pulse))
        v.subVectors(p,prev).multiplyScalar(1-drag).addScaledVector(flow,dt*drag)
        prev.copy(p);p.add(v)
      }
      // Alternating distance projections spread tension up the cord,
      // with a weak bending energy to filter out single-link ripples.
      for(let j=1;j<count;j++){
        const p=points[j].p
        q.addVectors(points[j-1].p,points[j+1].p).multiplyScalar(.5)
        p.lerp(q,oral?.165:.105)
      }
      for(let it=0;it<iterations;it++){
        for(let i=1;i<=count;i++){
          const j=it%2?i:count-i+1
          const p=points[j].p,head=points[j-1].p
          q.subVectors(p,head)
          const s=(1-len/Math.max(1e-8,q.length()))*(j===1?1:.5)
          if(j!==1)head.addScaledVector(q,s)
          p.addScaledVector(q,-s)
        }
      }
      // Reconstruct from the relaxed tangents without feeding projection
      // errors down the chain. Retain the pre-projection momentum.
      cursor.copy(points[0].p);old.copy(cursor)
      for(let j=1;j<=count;j++){
        const {p,prev}=points[j]
        tangent.subVectors(p,old).normalize()
        if(j>1&&tangent.dot(axis)<.914){
          tangent.addScaledVector(axis,-tangent.dot(axis))
          if(tangent.lengthSq()<1e-12)tangent.copy(axis)
          else tangent.setLength(Math.sqrt(1-.914**2)).addScaledVector(axis,.914)
        }
        axis.copy(tangent);old.copy(p)
        cursor.addScaledVector(tangent,len)
        prev.addScaledVector(v.subVectors(cursor,p),.92)
        p.copy(cursor)
        v.subVectors(p,prev).clampLength(0,dt*1.65)
        prev.copy(p).sub(v)
      }
    }
  }
  function pose(){
    inverse.copy(rig.root.quaternion).invert()
    for(const {points,count} of cords){
      prevAxis.copy(down);orientation.identity()
      for(let j=0;j<=count;j++){
        const {p,bone}=points[j]
        bone.position.copy(p).sub(rig.root.position).applyQuaternion(inverse).divideScalar(radius)
        tangent.subVectors(points[Math.min(count,j+1)].p,points[Math.max(0,j-1)].p)
          .normalize().applyQuaternion(inverse)
        turn.setFromUnitVectors(prevAxis,tangent)
        orientation.premultiply(turn)
        bone.quaternion.copy(orientation)
        prevAxis.copy(tangent)
      }
    }
  }
  return {cords,build,seed,move,pose}
}
