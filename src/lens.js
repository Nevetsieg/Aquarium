import {clamp} from './core.js'
export const maxZoom=32
// Keep the lens outside the tank. The first stops are primarily a dolly,
// then the narrower FOV takes over. 32x is the image scale at the reef plane.
export function lens(zoom,pose,aspect){
  const dolly=1+3.75*Math.tanh((zoom-1)/3.75)
  const fit=9.5*Math.abs(Math.sin(pose.yaw))+4.25*Math.abs(Math.sin(pose.pitch))
  const radius=18/dolly+1.5
  const distance=radius+fit/(dolly*dolly)
  const tan=Math.max(10.21,20.72/aspect)/36*19.5/(radius*zoom)
  return {distance,tan}
}
export function frame(camera,pose){
  const z=clamp(pose.zoom,1,maxZoom)
  const {distance:d,tan}=lens(z,pose,camera.aspect)
  const cx=clamp(pose.cx,-10.07*(1-1/z),10.07*(1-1/z))
  const cy=clamp(pose.cy,4.57/z,9.14-4.57/z)
  const ang=pose.yaw,tilt=pose.pitch
  camera.fov=360/Math.PI*Math.atan(tan)
  camera.position.set(cx+d*Math.sin(ang)*Math.cos(tilt),cy+d*Math.sin(tilt),1.5+d*Math.cos(ang)*Math.cos(tilt))
  camera.lookAt(cx,cy,1.5);camera.updateProjectionMatrix();camera.updateMatrixWorld()
}
// Intersection of an off-centre ray with the chosen subject's z plane,
// expressed relative to the camera's aim. Works for a tilted lens too.
export function offset(z,pose,aspect,x,y,plane){
  const {tan,distance:d}=lens(z,pose,aspect)
  const sx=Math.sin(pose.yaw),cx=Math.cos(pose.yaw),sy=Math.sin(pose.pitch),cy=Math.cos(pose.pitch)
  const u=x*aspect*tan,v=y*tan
  const dx=cx*u-sx*(cy+sy*v),dy=cy*v-sy,dz=-sx*u-cx*(cy+sy*v)
  const along=(plane-1.5-d*cx*cy)/dz
  return {x:d*sx*cy+along*dx,y:d*sy+along*dy}
}
