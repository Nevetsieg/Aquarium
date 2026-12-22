import {T,V,uni,clamp} from './core.js'
import {attention as senses} from './attention.js'
import {subjects} from './picking.js'
import {director,duration} from './cinema.js'
import {encodeMP4} from './mp4.js'
import {controls} from './ui.js'
import {marineSnow} from './dust.js'
import {reefDetail} from './detail.js'
import {reef,reefs,bathymetry,footShadows} from './reef.js'
import {grotto,morayEel,cucumber} from './benthic.js'
import {sandHeight} from './anatomy.js'
import {crustaceans} from './crustaceans.js'
import {coralPolyps} from './polyps.js'
import {softReef} from './contact.js'
import {frame,offset,maxZoom} from './lens.js'
import {Waves} from './surface.js'
import {caustics} from './caustics.js'
import {Water} from './fluid.js'
import {shoal} from './fish.js'
import {jellyfish} from './jelly/index.js'
import {anemone,anemoneDefaults} from './anemone.js'
import {streamlines} from './tracers.js'
import {bubbles} from './bubbles.js'
import {inverts} from './inverts.js'
import {tank,plankton,bake,composite} from './tank.js'
const $=s=>document.querySelector(s)
const renderer=new T.WebGLRenderer({powerPreference:'high-performance',canvas:$('canvas')})
renderer.setClearColor(new T.Color(.012,.019,.032),1)
renderer.info.autoReset=false
const camera=new T.PerspectiveCamera(29,1,.4,70),scene=new T.Scene()
reef(scene)
grotto(scene)
const residents=inverts(scene)
const bottom=bathymetry(scene)
const shadow=bake(renderer,scene)
const water=new Water(reefs)
for(let i=0;i<60;i++)water.step(.1)
const garden=[
  anemone(scene,water,3,.81,1.35,1.43,1.18,328,'#89385a','#fa7862','#ffd8ad'),
  anemone(scene,water,-7.55,1.14,1.02,1.03,1.05,192,'#205b62','#39cdac','#dcff8a'),
  anemone(scene,water,-1.51,.75,-3.76,.68,.78,126,'#6b4592','#c27cfa','#ffd9f6')]
for(let i=0;i<42;i++)for(const a of garden)a.step(1/60)
for(const a of garden)a.draw()
const waves=new Waves(),mirrors=tank(scene,waves),sunlight=caustics(renderer,waves)
const fish=shoal(scene,water,bottom),particles=plankton(scene,water),post=composite(renderer,camera)
const dust=marineSnow(scene,water,post.lens)
for(const a of garden)a.obj.layers.enable(1)
for(const a of fish.list)a.fish.traverse(o=>o.layers.enable(1))
const ground=sandHeight(scene),critters=crustaceans(scene,ground,water)
const moray=morayEel(scene,water)
const slugs=[cucumber(scene,ground,-2.14,2.49,1.13,0,'#a06948'),cucumber(scene,ground,6.1,2.51,.91,2.8,'#895132')]
const soft=softReef(scene,water,fish.list,garden)
const polyps=coralPolyps(soft,water),detail=reefDetail(scene)
const air=bubbles(scene,water),lines=streamlines(scene,water)
const jellies=jellyfish(scene,water)
const stars=residents.animals.filter(a=>a.arms)
const attention=senses(scene,water,ground,fish,critters,moray,garden)
const targets=subjects(fish,critters,slugs,moray,residents,soft,garden,jellies)
const macro=[
  {fish:{name:'海鳝',position:moray.head},size:1.55,vel:new V()},
  ...[critters[0],critters[3],slugs[0]].map(a=>({fish:a.root,size:1.02,magnification:a.shrimp?17.2:undefined,vel:a.velocity||new V()})),
  {fish:{name:'海葵',position:new V(3,1.52,1.89)},size:1.96,vel:new V(),anemone:true},
  {fish:{name:'海扇',position:new V(-1.04,3.02,-5.53)},size:2.08,vel:new V()},
  ...[['纽扣珊瑚虫',-5.58,.85,1.77],['鹿角珊瑚虫',-4.81,4.35,-.84],['海扇珊瑚虫',-1.04,3.12,-5.54],['脑珊瑚虫',1.51,.78,.395],['蔷薇珊瑚虫',-4.4,2.22,1.7]].map(([name,x,y,z])=>({fish:{name,position:new V(x,y,z)},magnification:16,vel:new V(),pitch:name==='蔷薇珊瑚虫'?.069:.035})),
  {fish:stars[1].root,vel:new V(),magnification:5.75},
  jellies[0].subject
]
const tour=director({fish,critters,slugs,moray,stars,soft,macro,post,attention,garden})
const focusPoint=new V(0,4,.9),eyeSpace=new V()
const focusLocal=new V(),probe=new V(),pointerRay=new T.Raycaster(),cursor=new T.Vector2()
let focusBone=null
// Anchor the measured point to the moving anatomy without re-reading depth each frame.
function bindFocus(rig,hit){
  let nearest=Infinity
  for(const bone of rig.bones){
    const d=probe.setFromMatrixPosition(bone.matrixWorld).distanceToSquared(hit)
    if(d<nearest){nearest=d;focusBone=bone}
  }
  focusLocal.copy(hit);focusBone.worldToLocal(focusLocal)
}
const neutral={zoom:1,cx:0,cy:4.57,yaw:0,pitch:0}
const desired={...neutral},actual={...desired},rate={zoom:0,cx:0,cy:0,yaw:0,pitch:0}
let following=null,zoom=1,wheelAnchor=null,paused=false,quality=1,night=0
let playing=false,elapsed=0,exporting=false,cancelled=false,aperture=.55,wasPaused=false
let last=performance.now(),acc=0,tick=0,frames=0,previous=last,fps=0
let drag=null,pending=null,pointer=null,hoverTime=0,previousClick=null
const cv=$('canvas')
function updateUI(){ui.state({paused,night,playing,exporting,trace:lines.obj.visible})}
function soften(dt){
  for(const key of Object.keys(actual)){
    const k=key==='zoom'?10.8:key==='pitch'||key==='yaw'?13:following?7.2:10.8
    const err=actual[key]-desired[key],w=rate[key]+k*err,decay=Math.exp(-k*dt)
    actual[key]=desired[key]+(err+w*dt)*decay
    rate[key]=(rate[key]-k*w*dt)*decay
    if(Math.abs(actual[key]-desired[key])<.00003&&Math.abs(rate[key])<.0001){actual[key]=desired[key];rate[key]=0}
  }
  zoom=clamp(actual.zoom,1,maxZoom)
  if(wheelAnchor){
    const {x,y,plane,wx,wy}=wheelAnchor
    const d=offset(zoom,actual,camera.aspect,x,y,plane)
    actual.cx=clamp(wx-d.x,-10.07*(1-1/zoom),10.07*(1-1/zoom))
    actual.cy=clamp(wy-d.y,4.57/zoom,9.14-4.57/zoom)
    rate.cx=rate.cy=0
    if(zoom===desired.zoom){
      desired.cx=actual.cx;desired.cy=actual.cy;wheelAnchor=null
    }
  }
  frameCamera()
}
function frameCamera(){frame(camera,actual)}
function resizeTo(w,h){
  camera.aspect=w/h
  renderer.setSize(w,h,false)
  post.resize(w,h);frameCamera()
}
function resize(){
  if(exporting)return
  wheelAnchor=null
  const ratio=Math.min(devicePixelRatio,Math.sqrt(3300000/(innerWidth*innerHeight)))*[.68,1,1.4][quality]
  post.lens.shaftSamples.value=[5,9,15][quality]
  resizeTo(Math.max(2,Math.round(innerWidth*ratio)),Math.max(2,Math.round(innerHeight*ratio)))
}
addEventListener('resize',resize);resize()
let waterTime=0,elasticTime=0
function step(){
  const dt=1/60
  tick++;waterTime+=dt
  if(waterTime+1e-8>=[4,3,2][water.precision]*dt){
    water.step(waterTime);waterTime=0;waves.drive(water);polyps.update();lines.update()
  }
  waves.step(dt)
  attention.step(dt)
  fish.move(dt,attention,jellies)
  for(const jelly of jellies)jelly.move(dt)
  // Soft tissue uses a fixed sub-clock. Fish and skeletal pose sampling
  // stay at 60 Hz. The fine setting solves all contact constraints each tick.
  elasticTime+=dt
  if(elasticTime+1e-8>=(water.precision===2?dt:2*dt)){
    soft.step(elasticTime);elasticTime=0
  }
  for(const a of critters)a.move(uni.t.value,dt)
  moray.move(uni.t.value);for(const a of slugs)a.move(uni.t.value)
  residents.move(uni.t.value);footShadows(critters,slugs)
  particles(dt);dust.move(dt);air(dt,uni.t.value)
  uni.t.value+=dt
}
function renderScene(){
  const pixels=renderer.domElement.height*.5*camera.projectionMatrix.elements[5]
  dust.prepare(camera,zoom,pixels)
  detail(camera,pixels,quality)
  for(const jelly of jellies)jelly.prepare(pixels,camera)
  polyps.prepare(camera,pixels)
  for(const a of fish.list){
    const depth=-eyeSpace.copy(a.fish.position).applyMatrix4(camera.matrixWorldInverse).z
    a.lod(pixels*a.size/Math.max(.4,depth))
  }
  sunlight.update();shadow();mirrors(renderer,scene,camera.position);post.render(scene)
}
function fadeLights(dt){
  uni.night.value+=(night-uni.night.value)*(1-Math.exp(-dt*1.93))
  if(Math.abs(uni.night.value-night)<.001)uni.night.value=night
}
function focal(){
  return clamp(-eyeSpace.copy(focusPoint).applyMatrix4(camera.matrixWorldInverse).z,.51,69)
}
function shot(t){
  const view=tour.at(t,camera.aspect)
  Object.assign(actual,view.pose);Object.assign(desired,view.pose)
  zoom=view.pose.zoom
  frameCamera();focusPoint.copy(view.target)
  post.lens.aperture.value=view.aperture
  post.lens.focal.value=focal()
}
function aimAtSubject(){
  if(following){
    const {fish:subject,node,vel}=following,p=subject.position
    if(node)p.addVectors(following.local,node.p)
    desired.zoom=following.magnification??clamp(7.6/following.size,2.7,maxZoom)
    const d=offset(desired.zoom,desired,camera.aspect,0,0,p.z)
    desired.cx=p.x+(vel?.x??0)*.24-d.x
    desired.cy=p.y+(vel?.y??0)*.24-d.y
    limitPan()
  }
}

function manualCamera(dt){
  aimAtSubject()
  soften(dt)
  if(focusBone)focusBone.localToWorld(focusPoint.copy(focusLocal))
  else if(following)focusPoint.copy(following.fish.position)
  post.lens.focal.value+=(focal()-post.lens.focal.value)*(1-Math.exp(-dt*18))
}
function animate(now){
  if(exporting){last=now;requestAnimationFrame(animate);return}
  const dt=clamp((now-last)/1000,0,.1)
  last=now
  fadeLights(dt)
  updateHover(now)
  if(!paused){
    acc+=Math.min(.083,dt)
    const start=tick
    while(acc>=1/60){step();acc-=1/60}
    if(start!==tick)for(const a of garden)a.draw()
    if(playing)elapsed+=(tick-start)/60
  }
  if(playing&&elapsed>=duration)stop()
  if(playing){
    shot(elapsed);ui.progress(elapsed/duration)
  }else manualCamera(dt)
  renderer.info.reset()
  renderScene()
  frames++
  if(now-previous>1200){
    fps=frames*1000/(now-previous)
    previous=now;frames=0
  }
  $('#load').hidden=true
  requestAnimationFrame(animate)
}

function cancelTap(){
  if(pending)clearTimeout(pending.timer)
  pending=null;previousClick=null
}
function release(){
  following=null;focusBone=null;wheelAnchor=null;ui.selection(null)
  pointer=null;attention.leave()
}
function manual(){
  if(playing)endTour()
  if(following||focusBone){
    Object.assign(desired,actual)
    release()
  }
}
function home(){
  if(exporting)return
  if(playing)endTour()
  release();cancelTap()
  focusPoint.set(0,4,.9);Object.assign(desired,neutral)
}
function observe(subject){
  if(exporting)return
  if(playing)endTour()
  release();cancelTap()
  following=subject
  desired.pitch=subject.pitch??(subject.fish.position.y<1?.065:.012)
  desired.yaw=0
  if(subject.rig&&subject.hit)bindFocus(subject.rig,subject.hit)
  ui.selection(subject)
  aimAtSubject()
}
function limitPan(){
  const w=1-1/desired.zoom
  desired.cx=clamp(desired.cx,-10.07*w,10.07*w)
  desired.cy=clamp(desired.cy,4.57/desired.zoom,9.14-4.57/desired.zoom)
}
function focus(x,y,factor,point=null){
  manual()
  const next=clamp(desired.zoom*factor,1,maxZoom)
  if(next===desired.zoom)return
  const nx=2*x/innerWidth-1,ny=1-2*y/innerHeight
  const plane=point?.z??1.5
  const d=offset(point?zoom:desired.zoom,point?actual:desired,camera.aspect,nx,ny,plane)
  const wx=point?.x??(desired.cx+d.x),wy=point?.y??(desired.cy+d.y)
  const end=offset(next,desired,camera.aspect,nx,ny,plane)
  desired.cx=wx-end.x;desired.cy=wy-end.y;desired.zoom=next
  limitPan()
  wheelAnchor=point?{x:nx,y:ny,plane,wx,wy}:null
}
function rayAt(x,y){
  cursor.set(x/innerWidth*2-1,1-y/innerHeight*2)
  pointerRay.setFromCamera(cursor,camera)
  return pointerRay.ray
}
function depthAt(x,y){return post.pick(x/innerWidth,1-y/innerHeight)}
function atZ(ray,z){
  const t=(z-ray.origin.z)/ray.direction.z
  return ray.at(t,new V())
}
function feed(x,y){
  const ray=rayAt(x,y),hit=depthAt(x,y)
  let d=3.64,z=1.5
  for(const a of fish.list){
    const p=a.fish.position
    if(hit&&hit.z>p.z+a.size*.55+.08)continue
    const dist=ray.distanceToPoint(p)
    if(dist<d){z=p.z;d=dist}
  }
  z=clamp(Math.max(z,hit?hit.z+.105:-8.5),-8.38,2.52)
  const p=atZ(ray,z)
  attention.feed(p)
  ui.reticle(x,y,'food')
}
function updateHover(now){
  if(!pointer||drag||playing||exporting)return
  const {x,y,dx,dy}=pointer
  if(now-hoverTime<(dx||dy?44:320))return
  hoverTime=now
  attention.point(rayAt(x,y),depthAt(x,y),dx,dy)
  pointer.dx=pointer.dy=0
}
function leave(){pointer=null;attention.leave()}
cv.oncontextmenu=e=>e.preventDefault()
cv.onauxclick=e=>e.preventDefault()
cv.onwheel=e=>{
  e.preventDefault()
  if(exporting)return
  cancelTap();leave()
  const x=e.clientX,y=e.clientY,nx=2*x/innerWidth-1,ny=1-2*y/innerHeight
  const anchor=wheelAnchor&&Math.abs(nx-wheelAnchor.x)+Math.abs(ny-wheelAnchor.y)<.003
    ?new V(wheelAnchor.wx,wheelAnchor.wy,wheelAnchor.plane):depthAt(x,y)
  const pixels=e.deltaY*(e.deltaMode===1?32:e.deltaMode===2?innerHeight:1)
  focus(x,y,Math.exp(-pixels*.0012),anchor)
  if(anchor&&pixels<0)focusPoint.copy(anchor)
}
cv.onpointerdown=e=>{
  if(exporting||drag)return
  e.preventDefault()
  leave()
  const x=e.clientX,y=e.clientY
  if(e.button===2){feed(x,y);return}
  if(e.button>1)return
  drag={x,y,id:e.pointerId,moved:false,button:e.button,stir:e.shiftKey&&e.button===0}
  cv.setPointerCapture(e.pointerId)
}
cv.onpointermove=e=>{
  if(exporting)return
  const x=e.clientX,y=e.clientY
  if(!drag){
    if(playing||e.buttons||e.pointerType==='touch')return
    const dx=pointer?pointer.dx+x-pointer.x:e.movementX,dy=pointer?pointer.dy+y-pointer.y:e.movementY
    pointer={x,y,dx,dy};return
  }
  if(e.pointerId!==drag.id)return
  let dx=x-drag.x,dy=y-drag.y
  if(!drag.moved&&Math.hypot(dx,dy)<4)return
  if(!drag.moved){
    cancelTap()
    if(!drag.stir)manual()
    drag.moved=true
    cv.style.cursor=drag.button===1?'grabbing':'move'
  }
  wheelAnchor=null
  if(drag.stir){
    const p=atZ(rayAt(x,y),1.33)
    const v=new V(dx*.045,-dy*.045,-.02).clampLength(0,.84)
    water.kick(p,v,.67)
  }else if(drag.button===0){
    desired.yaw=clamp(desired.yaw-dx*.00145,-.164,.164)
    desired.pitch=clamp(desired.pitch+dy*.00145,-.09,.09)
  }else{
    if(desired.zoom<1.12)desired.zoom=1.12
    const h=2*Math.tan(camera.fov*Math.PI/360)*(camera.position.z-clamp(focusPoint.z,-8.6,2.9))
    desired.cx-=dx*h/innerHeight;desired.cy+=dy*h/innerHeight;limitPan()
  }
  drag.x=x;drag.y=y
}

function tap(x,y,onlyFocus){
  const now=performance.now(),prev=previousClick
  const adjacent=prev&&now-prev.time<=360&&Math.hypot(x-prev.x,y-prev.y)<9
  const count=adjacent?prev.count+1:1
  const hit=depthAt(x,y)
  if(pending){
    clearTimeout(pending.timer)
    if(!adjacent)targets.disturb(pending.subject)
    pending=null
  }
  if(playing)endTour()
  if(!hit){if(count===2)home();return}
  release()
  focusPoint.copy(hit)
  ui.reticle(x,y)
  if(onlyFocus){previousClick=null;return}
  rayAt(x,y)
  const subject=targets.identify(pointerRay,hit)??(adjacent?prev.subject:null)
  if(count===2){
    if(subject)observe(subject)
    else home()
  }else if(count>=3&&subject?.kind==='star'){
    // A rapid triple tap also counts, even when the middle tap began a follow.
    for(let n=0;n<3&&!subject.a.falling;n++)targets.disturb(subject)
  }else if(subject){
    pending={subject,timer:setTimeout(()=>{targets.disturb(subject);pending=null},360)}
  }else soft.touch(hit)
  previousClick={time:now,x,y,count,subject}
}
function endDrag(){drag=null;cv.style.cursor=''}
cv.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return
  if(!drag.moved&&drag.button===0&&!exporting)tap(e.clientX,e.clientY,e.shiftKey)
  endDrag()
}
cv.onpointercancel=()=>{endDrag();leave();cancelTap()}
cv.onpointerleave=leave
window.addEventListener('blur',()=>{endDrag();leave()})

function toggle(){if(!exporting){paused=!paused;updateUI()}}
function blue(){if(!exporting){night=1-night;updateUI()}}
function trace(){if(!exporting){lines.toggle();updateUI()}}
function full(){
  if(document.fullscreenElement)document.exitFullscreen()
  else document.documentElement.requestFullscreen().catch(()=>{})
}
function play(){
  if(exporting)return
  if(playing){toggle();return}
  cancelTap();endDrag();release()
  wasPaused=paused;paused=false
  playing=true;elapsed=0;tour.reset()
  for(const key of Object.keys(rate))rate[key]=0
  updateUI()
}
function endTour(){
  if(!playing)return
  playing=false;paused=wasPaused
  post.lens.aperture.value=aperture
  updateUI()
}
function stop(){
  if(exporting){cancelled=true;return}
  endTour();home()
}
let exportProgress=0,exportError=null
async function exportDemo(options={}){
  if(exporting)return
  endTour();cancelTap();endDrag();release()
  const oldPose={...actual},wasFocused=focusPoint.clone(),oldLens=post.lens.focal.value
  const height=options.height??[720,1080,1440][quality]
  const fps=options.fps??30
  const seconds=options.seconds??duration
  const wasTracing=lines.obj.visible
  if(wasTracing)lines.toggle()
  exporting=true;cancelled=false;exportError=null
  ui.open();updateUI()
  exportProgress=0;ui.progress(0)
  tour.reset()
  let movie=null
  try{
    resizeTo(Math.round(height*16/9),height)
    renderer.info.reset()
    movie=await encodeMP4(cv,{fps,seconds,
      draw(t,n){
        if(n)for(let i=0;i<60/fps;i++){step();fadeLights(1/60)}
        for(const a of garden)a.draw()
        shot(t);renderer.info.reset();renderScene()
      },
      progress(v){exportProgress=v;ui.progress(v)},
      cancelled:()=>cancelled
    })
    if(movie)exportProgress=1
  }catch(e){
    exportError=String(e)
    console.error('MP4 export',e)
  }finally{
    Object.assign(actual,oldPose);Object.assign(desired,oldPose);zoom=actual.zoom
    for(const key of Object.keys(rate))rate[key]=0
    focusPoint.copy(wasFocused)
    post.lens.aperture.value=aperture
    post.lens.focal.value=oldLens
    exporting=false
    if(wasTracing)lines.toggle()
    resize();updateUI()
    ui.movie(movie,!!exportError)
    previous=last=performance.now();frames=0;acc=0
  }
  return movie?.size??0
}
const ui=controls(macro,{
  reset:home,demo:play,pause:toggle,stop,movie:exportDemo,night:blue,full,trace,observe,
  quality(i){quality=i;resize()},
  precision(i){water.precision=i},
  dof(v){aperture=post.lens.aperture.value=v},
  power(v){water.power=uni.surge.value=v},
  tentacles(values){for(const plant of garden)Object.assign(plant.motion,values)}
},anemoneDefaults)
updateUI()
window.addEventListener('keydown',e=>{
  if(e.repeat||e.ctrlKey||e.altKey||e.metaKey)return
  if(e.key==='Escape'){
    if(document.body.classList.contains('open'))ui.open()
    else if(exporting||playing)stop()
    else home()
    return
  }
  if(exporting)return
  if(e.code==='Space'&&!['BUTTON','A'].includes(e.target.tagName)){e.preventDefault();toggle()}
  switch(e.key.toLowerCase()){
    case 'v':trace();break
    case 'f':full();break
    case 'n':blue();break
    case '0':home();break
    case 'd':play();break
  }
})
if(location.search.includes('test'))window.aquarium={
  scene,water,waves,sunlight,fish,garden,jellies,soft,polyps,moray,slugs,residents,stars,critters,ground,post,focusPoint,lines,renderer,camera,focus,step,shadow,renderScene,uni,home,toggle,macro,
  targets,attention,dust,exportDemo,tour,duration,shot,play,stop,actual,desired,observe,fadeLights,manualCamera,
  pick(x,y){rayAt(x,y);return targets.identify(pointerRay,depthAt(x,y))},
  setPose(target,mag,yaw,pitch,dx=0,dy=0){
    const pose={zoom:mag,yaw,pitch}
    const d=offset(mag,pose,camera.aspect,0,0,target.z)
    frame(camera,{...pose,cx:target.x+dx-d.x,cy:target.y+dy-d.y})
  },
  get stats(){return {zoom,focusBone:focusBone?.name??null,cx:actual.cx,cy:actual.cy,yaw:actual.yaw,pitch:actual.pitch,tracking:following?.fish.name??null,
    fps,time:uni.t.value,triangles:renderer.info.render.triangles,calls:renderer.info.render.calls,
    night,paused,playing,elapsed,quality,precision:water.precision,exporting,exportProgress,exportError}}
}
requestAnimationFrame(animate)
