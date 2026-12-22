import {icon} from './icons.js'
const $=selector=>document.querySelector(selector)
export function controls(macro,actions,anemoneDefaults){
  function show(id,glyph,label){
    const button=$('#'+id)
    button.innerHTML=icon(glyph)
    if(label)button.setAttribute('aria-label',label)
  }
  function pressed(el,value){el.setAttribute('aria-pressed',String(!!value))}
  for(const [id,glyph] of Object.entries({
    reset:'reset',macro:'lens',night:'sun',demo:'play',stop:'stop',movie:'movie',save:'save',pause:'freeze',full:'fill',settings:'gear'
  }))show(id,glyph)
  for(const el of document.querySelectorAll('[data-icon]'))el.innerHTML=icon(el.dataset.icon)
  const panels=[['settings','options'],['macro','atlas']]
  function open(id){
    let any=false
    for(const [key,panel] of panels){
      const button=$('#'+key),p=$('#'+panel),visible=id===key&&p.hidden
      button.setAttribute('aria-expanded',String(visible))
      p.hidden=!visible
      any||=visible
    }
    document.body.classList.toggle('open',any)
  }
  for(const [key] of panels)$('#'+key).onclick=()=>open(key)
  for(const [id,fn] of Object.entries(actions)){
    if(!['quality','precision','power','dof','observe','tentacles'].includes(id)){
      $('#'+id).onclick=()=>{if(id!=='trace')open();fn()}
    }
  }
  document.addEventListener('pointerdown',e=>{if(e.target.tagName==='CANVAS')open()})
  for(const id of ['quality','precision']){
    const parent=$('#'+id)
    for(const [i,name] of ['low','med','high'].entries()){
      const choice=document.createElement('button')
      choice.dataset.level=String(i)
      choice.innerHTML=icon(name)
      choice.setAttribute('aria-label',parent.getAttribute('aria-label')+['低','中','高'][i])
      pressed(choice,i===1)
      choice.onclick=()=>{
        for(const b of parent.children)pressed(b,b===choice)
        actions[id](i)
      }
      parent.append(choice)
    }
  }
  for(const id of ['power','dof'])$('#'+id).oninput=e=>actions[id](Number(e.target.value))
  // A local preview shortcut keeps this panel open while adjusting.
  const host=macro.find(subject=>subject.anemone)
  const preview=$('#view-anemone'),restore=$('#reset-anemone')
  preview.style.backgroundImage='url("'+__THUMBS__[macro.indexOf(host)]+'")'
  preview.innerHTML='<svg viewBox="0 0 46 25" aria-hidden="true"><path d="M2 8V5Q2 2 5 2h4m28 0h4q3 0 3 3v3M2 17v3q0 3 3 3h4m28 0h4q3 0 3-3v-3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
  preview.onclick=()=>preview.getAttribute('aria-pressed')==='true'?actions.reset():actions.observe(host)
  const key='aquarium.anemone.v1'
  const fields=Object.keys(anemoneDefaults)
  function applyMotion(){
    const values={}
    for(const id of fields){
      const input=$('#'+id)
      values[id]=input.valueAsNumber
      input.setAttribute('aria-valuetext',values[id]+'%')
    }
    actions.tentacles(values)
    restore.disabled=fields.every(id=>values[id]===anemoneDefaults[id])
    return values
  }
  // file:// pages can run with storage disabled. Live controls still work.
  let saved
  try{saved=JSON.parse(localStorage.getItem(key))}catch{}
  for(const id of fields){
    const input=$('#'+id),v=saved?.[id]
    input.value=Number.isInteger(v)&&v>=0&&v<=100?v:anemoneDefaults[id]
    input.oninput=()=>{
      const values=applyMotion()
      try{localStorage.setItem(key,JSON.stringify(values))}catch{}
    }
  }
  restore.onclick=()=>{
    for(const id of fields)$('#'+id).value=anemoneDefaults[id]
    applyMotion()
    try{localStorage.removeItem(key)}catch{}
  }
  applyMotion()
  for(const [i,subject] of macro.entries()){
    const b=document.createElement('button')
    b.style.backgroundImage='url("'+__THUMBS__[i]+'")'
    b.setAttribute('aria-label',subject.fish.name)
    b.dataset.index=String(i)
    b.onclick=()=>{actions.observe(subject);open()}
    $('#atlas').append(b)
  }
  function selection(item){
    pressed(preview,item===host)
    preview.setAttribute('aria-label',item===host?'回到全景':'近看海葵')
    for(const [i,b] of Array.from($('#atlas').children).entries())pressed(b,macro[i]===item)
  }
  document.addEventListener('fullscreenchange',()=>show('full',document.fullscreenElement?'shrink':'fill',document.fullscreenElement?'退出全屏':'全屏'))
  function reticle(x,y,glyph){
    const ring=$('#reticle')
    ring.innerHTML=glyph?icon(glyph):''
    ring.style.left=x+'px';ring.style.top=y+'px'
    for(const a of ring.getAnimations())a.cancel()
    ring.animate([{transform:'scale(1.42)',opacity:0},{transform:'scale(.94)',opacity:1,offset:.29},{transform:'scale(1.09)',opacity:0}],{duration:725})
  }
  let hide
  function wake(){
    document.body.classList.add('active')
    clearTimeout(hide)
    hide=setTimeout(()=>document.body.classList.remove('active'),2900)
  }
  for(const code of ['pointermove','pointerdown','keydown','wheel'])window.addEventListener(code,wake,{passive:true})
  function progress(value){
    const bar=$('#meter')
    bar.hidden=value===null
    if(!bar.hidden){
      bar.setAttribute('aria-valuenow',Math.round(100*value))
      bar.firstElementChild.style.transform='scaleX('+value+')'
    }
  }
  function state({paused,night,playing,exporting,trace}){
    document.body.classList.toggle('rendering',exporting)
    show('night',night?'moon':'sun',night?'渐变开灯':'渐变关灯')
    pressed($('#night'),night)
    show('demo',playing&&!paused?'pause':'play',playing?(paused?'继续演示':'暂停演示'):'播放演示')
    $('#stop').disabled=!playing&&!exporting
    $('#stop').setAttribute('aria-label',exporting?'取消导出':'结束演示')
    $('#movie').disabled=exporting
    $('#pause').hidden=playing
    pressed($('#pause'),paused)
    pressed($('#trace'),trace)
    $('#pause').setAttribute('aria-label',paused?'恢复时间':'冻结时间')
    if(!exporting&&!playing)progress(null)
    if(exporting)show('movie','movie','正在渲染')
  }
  let previousURL,notify
  function movie(blob,failed){
    clearTimeout(notify)
    if(blob){
      if(previousURL)URL.revokeObjectURL(previousURL)
      const save=$('#save')
      save.href=previousURL=URL.createObjectURL(blob)
      save.hidden=false
      save.click()
    }
    show('movie',blob?'check':failed?'error':'movie',blob?'影片已生成':failed?'导出失败，请使用支持 H.264 WebCodecs 的浏览器':'渲染为 MP4')
    notify=setTimeout(()=>show('movie','movie','渲染为 MP4'),failed?6500:2400)
    wake()
  }
  wake()
  return {state,open,progress,movie,reticle,selection,wake}
}
