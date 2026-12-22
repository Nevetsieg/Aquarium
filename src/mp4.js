// ISO/IEC 14496-12, a single fixed-rate AVC track. WebCodecs emits length-
// prefixed access units and the corresponding AVCDecoderConfigurationRecord.
// One chunk, one sample per video frame, keyframes indexed for seeking.
const byte=x=>Uint8Array.of(x)
const u16=x=>Uint8Array.of(x>>>8,x)
const u32=x=>Uint8Array.of(x>>>24,x>>>16,x>>>8,x)
const zero=n=>new Uint8Array(n)
const ascii=str=>new TextEncoder().encode(str)
const full=(flags=0)=>u32(flags)
const cat=(...chunks)=>{
  const bytes=new Uint8Array(chunks.reduce((n,a)=>n+a.length,0))
  let p=0
  for(const a of chunks){bytes.set(a,p);p+=a.length}
  return bytes
}
const box=(type,...data)=>{
  const bytes=cat(...data)
  return cat(u32(8+bytes.length),ascii(type),bytes)
}
const matrix=cat(u32(65536),zero(12),u32(65536),zero(12),u32(0x40000000))
function movie(samples,description,width,height,fps){
  if(!description||!samples.length)throw Error('Missing AVC configuration')
  const ftyp=box('ftyp',ascii('isom'),u32(512),ascii('isomiso2avc1mp41'))
  const n=samples.length,clock=fps*1000
  const mvhd=box('mvhd',full(),zero(8),u32(clock),u32(1000*n),u32(65536),u16(256),zero(10),matrix,zero(24),u32(2))
  const tkhd=box('tkhd',full(7),zero(8),u32(1),zero(4),u32(1000*n),zero(16),matrix,u32(width*65536),u32(height*65536))
  const mdhd=box('mdhd',full(),zero(8),u32(clock),u32(1000*n),u16(0x55c4),zero(2))
  const hdlr=box('hdlr',full(),zero(4),ascii('vide'),zero(12),ascii('VideoHandler'),byte(0))
  const vmhd=box('vmhd',full(1),zero(8))
  const dinf=box('dinf',box('dref',full(),u32(1),box('url ',full(1))))
  const avc1=box('avc1',zero(6),u16(1),zero(16),u16(width),u16(height),u32(72<<16),u32(72<<16),zero(4),
    u16(1),zero(32),u16(24),u16(65535),box('avcC',description))
  const stsd=box('stsd',full(),u32(1),avc1)
  const stts=box('stts',full(),u32(1),u32(n),u32(1000))
  const stsc=box('stsc',full(),u32(1),u32(1),u32(n),u32(1))
  const stsz=box('stsz',full(),u32(0),u32(n),...samples.map(a=>u32(a.bytes.length)))
  const keys=samples.flatMap((s,i)=>s.key?[u32(i+1)]:[])
  const stss=box('stss',full(),u32(keys.length),...keys)
  // Place the index before the media so playback can start while streaming.
  function header(offset){
    const stco=box('stco',full(),u32(1),u32(offset))
    const stbl=box('stbl',stsd,stts,stsc,stsz,stco,stss)
    const mdia=box('mdia',mdhd,hdlr,box('minf',vmhd,dinf,stbl))
    return box('moov',mvhd,box('trak',tkhd,mdia))
  }
  const headerSize=header(0).length
  const mdatSize=samples.reduce((n,s)=>n+s.bytes.length,8)
  const moov=header(ftyp.length+headerSize+8)
  return new Blob([ftyp,moov,u32(mdatSize),ascii('mdat'),...samples.map(s=>s.bytes)],{type:'video/mp4'})
}

export async function encodeMP4(canvas,{fps=30,seconds,draw,progress,cancelled}){
  if(!window.VideoEncoder||!window.VideoFrame)throw Error('WebCodecs unavailable')
  const {width,height}=canvas
  const samples=[]
  let config,description,failure
  const level=height>1080?'33':'28'
  // Baseline (no B frames) makes decode order presentation order. Avoid
  // quality modes that can reorder output, and check timestamps as a guard.
  for(const accel of ['prefer-hardware','no-preference','prefer-software']){
    const option={codec:'avc1.4200'+level,width,height,framerate:fps,bitrate:Math.round(width*height*fps*.325),
      hardwareAcceleration:accel,latencyMode:'realtime',avc:{format:'avc'}}
    if((await VideoEncoder.isConfigSupported(option)).supported){config=option;break}
  }
  if(!config)throw Error('The system has no compatible H.264 encoder')
  const encoder=new VideoEncoder({
    output(chunk,meta){
      const current=meta?.decoderConfig?.description
      if(current)description=new Uint8Array(current).slice()
      if(Math.abs(chunk.timestamp-Math.round(samples.length*1e6/fps))>2)failure=Error('Non-monotonic AVC timestamps')
      const bytes=new Uint8Array(chunk.byteLength)
      chunk.copyTo(bytes)
      samples.push({key:chunk.type==='key',bytes})
    },
    error(e){failure=e}
  })
  const total=Math.round(seconds*fps)
  try{
    encoder.configure(config)
    let flushTime=performance.now()
    for(let i=0;i<total;i++){
      if(failure)throw failure
      if(cancelled())return null
      draw(i/fps,i)
      const data=new VideoFrame(canvas,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)})
      try{encoder.encode(data,{keyFrame:!(i%(2*fps))})}finally{data.close()}
      if(performance.now()-flushTime>55||encoder.encodeQueueSize>=5||i===0){
        progress((i+1)/total)
        if(encoder.encodeQueueSize>8)await encoder.flush()
        // Yield for events, including cancel, without waiting on the refresh rate.
        await new Promise(resolve=>setTimeout(resolve,0))
        flushTime=performance.now()
      }
    }
    await encoder.flush()
    if(failure)throw failure
    if(cancelled())return null
    if(samples.length!==total)throw Error('Encoder dropped a frame')
    return movie(samples,description,width,height,fps)
  }finally{if(encoder.state!=='closed')encoder.close()}
}
