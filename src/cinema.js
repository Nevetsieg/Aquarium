import {V,clamp,sin,cos} from './core.js'
import {offset} from './lens.js'

// Real-time playback and the offline renderer evaluate the same shot list.
// Each lens path is relative to the live actor, including its response to a cue.
const cuts=[0,4,9,13.5,18,22,27,32,36,41,45,49,55,59,64]
export const duration=cuts.at(-1)
export function director({fish,critters,slugs,moray,stars,soft,macro,post,attention,garden}){
  let action=-1
  const p=new V(),v=new V()
  const lead=new V()
  function reset(){action=-1;lead.set(0,0,0)}
  function at(t,aspect){
    const i=clamp(cuts.findIndex(c=>c>Math.min(t,duration-.00001))-1,0,cuts.length-2)
    const u=clamp((t-cuts[i])/(cuts[i+1]-cuts[i])),e=u*u*(3-2*u)
    let target=p.set(0,4.57,1.5),zoom=1,pitch=.004,yaw=0,dx=0,dy=0,aperture=.61
    function cue(start,fn){
      if(u>start&&action!==i){action=i;fn()}
    }
    switch(i){
      case 0:
        zoom=1+.088*e;yaw=-.024+.044*e;pitch=.002
        break
      case 1:{
        const a=fish.list[0]
        target=a.fish.position
        dx=.162*a.vel.x;dy=.04
        zoom=2.79+.61*e;yaw=-.075+.16*e;pitch=.032;aperture=1.04
        break
      }
      case 2:
        target=p.set(3.07+.21*e,1.77,2.14)
        zoom=4.2+1.35*e;pitch=.051;yaw=.09-.175*e;aperture=.89
        cue(.32,()=>garden[0].push(v.set(3.08,1.7,2.09),lead.set(.72,-.06,-.06),1.2))
        break
      case 3:{
        const a=critters[3]
        target=a.root.position;dx=.078*cos(a.root.rotation.y);dy=.036
        zoom=16.48+2.25*e;pitch=.054;yaw=-.093+.186*e;aperture=.97
        break
      }
      case 4:
        target=critters[0].root.position;dy=.106
        zoom=5.78+.68*e;yaw=.094-.185*e;pitch=.067;aperture=.88
        cue(.24,()=>critters[0].startle())
        break
      case 5:
        target=moray.head;dx=-.32;dy=-.031
        zoom=5.77-.92*e;pitch=.012;yaw=-.11+.148*e;aperture=.91
        cue(.39,()=>moray.startle())
        break
      case 6:
        target=macro[6].fish.position
        zoom=14.26+1.74*e;pitch=.037;yaw=-.062+.103*e;aperture=.81
        cue(.18,()=>soft.touch(post.pick(.5,.5)||target))
        break
      case 7:
        target=slugs[0].root.position;dy=.054
        zoom=6.77+.39*e;pitch=.067;yaw=-.106+.207*e;aperture=.83
        break
      case 8:{
        const a=stars[1]
        target=p.copy(a.root.position)
        zoom=4.39+.95*e;pitch=.036;yaw=-.076+.158*e;aperture=1.02
        cue(.21,()=>a.startle(1))
        break
      }
      case 9:
        target=p.set(-2.39+.78*e,3.21,1.65-7.12*clamp((u-.22)*1.84))
        zoom=3.55+.41*e;yaw=.06-.116*e;pitch=.014;aperture=1.51
        break
      case 10:
        target=macro[8].fish.position;dx=-.12+.32*e
        zoom=22.3+2.87*e;pitch=.031;yaw=.049-.111*e;aperture=1.06
        break
      case 11:
        target=macro[12].fish.position
        zoom=3.41+.48*e;pitch=.023;yaw=-.103+.183*e;aperture=.41
        break
      case 12:{
        const a=fish.list[1]
        target=a.fish.position
        zoom=2.87-.34*e;yaw=-.104+.128*e;pitch=.013;aperture=.83
        cue(.06,()=>attention.feed(v.set(clamp(target.x+1.65*cos(a.yaw),-8.3,8.3),target.y+.68,target.z-1.6*sin(a.yaw))))
        break
      }
      default:
        zoom=1.135-.135*e;yaw=.045-.045*e;pitch=.008*(1-e)
    }
    const pose={zoom,pitch,yaw}
    const d=offset(zoom,pose,aspect,0,0,target.z)
    pose.cx=target.x+dx-d.x;pose.cy=target.y+dy-d.y
    return {pose,target,aperture,shot:i}
  }
  return {at,reset}
}
