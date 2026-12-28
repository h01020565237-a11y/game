const WaveAudio=(()=>{
 const rate=24000,cache={},urls={};
 function pcm(kind){
  if(cache[kind])return cache[kind];
  const blade=kind==='slash'||kind==='spin',turret=kind==='turret',len=kind==='slash'?.39:kind==='spin'?.17:turret?.075:.23;
  let seed=3742,lo=0,mid=0,phase=0,peak=0;
  const out=new Float32Array(Math.ceil(rate*len));
  for(let i=0;i<out.length;i++){
   const t=i/rate,f=t/len,noise=((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648)-1;
   lo+=.14*(noise-lo);mid+=(.86-.52*f)*(noise-mid);
   const sin=Math.sin,s=Math.PI*2*t;
   let value;
   if(blade){
    const z=Math.max(0,t-.038);
    value=(mid-lo)*1.7*Math.exp(-((f-.19)**2)/.016)+.16*sin(s*(1270-1950*t))*Math.exp(-((f-.2)**2)/.009);
    if(z>0)value+=(sin(z*2*Math.PI*1840)+.45*sin(z*2*Math.PI*2890)+.22*sin(z*2*Math.PI*3370))*.26*Math.exp(-13*z)*Math.min(1,z*340)+.55*noise*Math.exp(-115*z);
   }else if(turret){
    phase+=2*Math.PI*(68+95*Math.exp(-75*t))/rate;
    const crack=(mid-lo)*1.9*Math.exp(-95*t)+noise*.75*Math.exp(-160*t);
    const thump=(.85*sin(phase)+.32*sin(phase*1.52))*Math.exp(-42*t);
    value=thump*.72+crack*.68
   }else{
    phase+=2*Math.PI*(kind==='pulse'?310+920*Math.exp(-18*t):kind==='shot'?150+990*Math.exp(-39*t):108+250*Math.exp(-48*t))/rate;
    value=(.7*sin(phase)+.24*sin(phase*2.04))*Math.exp(-18*t)+noise*Math.exp(-50*t)*.56
   }
   out[i]=value*Math.min(1,t*490,(len-t)*90);peak=Math.max(peak,Math.abs(out[i]))
  }
  const gain=kind==='slash'?.82:kind==='spin'?.39:turret?.32:.34;
  for(let i=0;i<out.length;i++)out[i]=gain*Math.tanh(2.2*out[i]/peak);
  return cache[kind]=out
 }
 function wave(kind){
  let a=pcm(kind),b=new ArrayBuffer(44+2*a.length),v=new DataView(b);
  for(const [pos,str] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']])for(let i=0;i<str.length;i++)v.setUint8(pos+i,str.charCodeAt(i));
  for(let [pos,val] of [[4,b.byteLength-8],[16,16],[24,rate],[28,rate*2],[40,b.byteLength-44]])v.setUint32(pos,val,true);
  for(let [pos,val] of [[20,1],[22,1],[32,2],[34,16]])v.setUint16(pos,val,true);
  a.forEach((n,i)=>v.setInt16(44+2*i,n*32767,true));return b
 }
 function make(report=()=>{}){
  let ctx,muted=false,active=new Set(),buffers={},last={},fallback,version=0;
  function media(k){
   if(muted)return;
   try{
    if(!urls[k])urls[k]=URL.createObjectURL(new Blob([wave(k)],{type:'audio/wav'}));
    if(!fallback)fallback=new Audio();fallback.src=urls[k];
    const v=version;
    fallback.play().then(()=>{if(v===version)report('on')}).catch(()=>{if(v===version)report('blocked')})
   }catch{report('blocked')}
  }
  function play(k,force=false){
   if(muted)return;
   const now=performance.now();
   if(!force&&now-(last[k]??-999)<(k==='turret'?40:90))return;
   last[k]=now;
   if(ctx?.state!=='running'){media(k);return}
   try{
    if(!buffers[k]){let a=pcm(k),b=ctx.createBuffer(1,a.length,rate);b.getChannelData(0).set(a);buffers[k]=b}
    const src=ctx.createBufferSource();src.buffer=buffers[k];src.connect(ctx.destination);src.onended=()=>{src.disconnect();active.delete(src)};active.add(src);src.start();report('on')
   }catch{media(k)}
  }
  function unlock(test=false,existing){
   muted=false;
   const v=++version;
   try{
    if(!ctx||ctx.state==='closed'){ctx=existing||new (window.AudioContext||window.webkitAudioContext)();buffers={}}
    if(ctx.state==='running'){if(test)play('slash',true);return}
    let done=false;
    const finish=()=>{if(done||muted||v!==version)return;done=true;if(test)play('slash',true)};
    Promise.resolve(ctx.resume()).then(finish,finish);setTimeout(finish,350)
   }catch{if(test)media('slash')}
  }
  function mute(){muted=true;version++;for(const s of active)try{s.stop()}catch{}active.clear();fallback?.pause();report('off')}
  return {play,unlock,mute}
 }
 return {make,wave,pcm}
})();
