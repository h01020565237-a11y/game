// Shared combat SFX. No damage, timing or input changes.
(()=>{
'use strict';
const decoded=new Map(),loading=new Set(),last=new Map(),generated=new Map(),active=new Set();
const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1), mediaPools=new Map(), mediaURLs=new Map();
let primed=false, lastError='', lastRoute='', lastChannel='';
const samplePaths={fist:'assets/sounds/punch-001.flac',glove:'assets/sounds/boxer-custom.mp3',sword:'assets/weapon-feedback/sword.flac',hammer:'assets/weapon-feedback/hammer.flac',pistol:'assets/weapon-feedback/pistol.flac',sniper:'assets/weapon-feedback/sniper.flac'};
function context(){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;if(!audio15||audio15.state==='closed')audio15=new AC();return audio15}catch{return null}}
function preload(ctx){for(const [key,path] of Object.entries(samplePaths)){if(decoded.has(key)||loading.has(key))continue;loading.add(key);fetch(path).then(r=>{if(!r.ok)throw Error('sfx HTTP '+r.status);return r.arrayBuffer()}).then(b=>ctx.decodeAudioData(b)).then(b=>decoded.set(key,b)).catch(()=>{}).finally(()=>loading.delete(key));}}
function unlock(){if(!sound15)return;const ctx=context();if(ctx&&ctx.state!=='running')Promise.resolve(ctx.resume()).catch(e=>{lastError=e.name||'resume'});if(ctx&&!preloaded){preloaded=true;preload(ctx)}if(ios||!ctx)primeMedia();}
let preloaded=false;
for(const ev of ['pointerdown','pointerup','touchend','keydown','click'])window.addEventListener(ev,unlock,{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&sound15&&audio15?.state==='suspended')audio15.resume().catch(()=>{})});
function synth(ctx,k){const id=k+':'+ctx.sampleRate+(ctx.mediaPCM?':media':'');if(generated.has(id))return generated.get(id);
const dur={swing:.095,blade:.13,magic:.14,shot:.105,punch:.11,heavy:.16,hit:.075,hurt:.15,cast:.15}[k]||.10;
const n=Math.ceil(ctx.sampleRate*dur),b=ctx.createBuffer(1,n,ctx.sampleRate),a=b.getChannelData(0);let low=0,phase=0,seed=2911;
for(let i=0;i<n;i++){let t=i/ctx.sampleRate,f=t/dur;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const noise=seed/2147483648-1;low+=.16*(noise-low);let freq=k==='magic'||k==='cast'?490+550*f:k==='hurt'?145-70*f:k==='heavy'?115-45*f:k==='punch'?185-95*f:240-140*f;phase+=2*Math.PI*freq/ctx.sampleRate;
let v=k==='swing'||k==='blade'?(noise-low)*Math.sin(Math.PI*f)*(k==='blade'?.8:.48):k==='magic'||k==='cast'?(Math.sin(phase)*.55+(noise-low)*.18)*Math.exp(-4*f):k==='shot'?(.85*noise+.15*Math.sin(phase))*Math.exp(-8*f):(.65*low+.37*Math.sin(phase)+.25*noise*Math.exp(-12*f))*Math.exp(-5*f);
a[i]=v*Math.min(1,t*900,(dur-t)*300);}
generated.set(id,b);return b}
function wavURL(k){if(mediaURLs.has(k))return mediaURLs.get(k);const rate=24000,buf=synth({mediaPCM:true,sampleRate:rate,createBuffer:(c,n)=>{const a=new Float32Array(n);return {getChannelData:()=>a}}},k),a=buf.getChannelData(0),b=new ArrayBuffer(44+a.length*2),v=new DataView(b);
for(const [pos,s] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']])for(let i=0;i<s.length;i++)v.setUint8(pos+i,s.charCodeAt(i));
for(const [pos,n] of [[4,b.byteLength-8],[16,16],[24,rate],[28,rate*2],[40,a.length*2]])v.setUint32(pos,n,true);for(const [pos,n] of [[20,1],[22,1],[32,2],[34,16]])v.setUint16(pos,n,true);
const gain=k==='swing'?.55:k==='hurt'?.85:.95;for(let i=0;i<a.length;i++)v.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,a[i]*gain))*32767),true);
const url=URL.createObjectURL(new Blob([b],{type:'audio/wav'}));mediaURLs.set(k,url);return url}
const mediaKinds={swing:'swing','basic-hit':'punch',gun:'shot','skill-hit':'hit','auto-hit':'hit',hurt:'hurt',cast:'cast'};
function pool(channel){if(mediaPools.has(channel))return mediaPools.get(channel);const rows=Array.from({length:channel==='basic-hit'?2:1},()=>{const el=new Audio(wavURL(mediaKinds[channel]||'hit'));el.preload='auto';el.playsInline=true;return {el,primed:false,serial:0}});const p={rows,i:0};mediaPools.set(channel,p);return p}
function primeMedia(){try{for(const channel of Object.keys(mediaKinds)){for(const row of pool(channel).rows){if(row.primed||row.priming)continue;row.priming=true;const id=++row.serial;row.el.muted=true;Promise.resolve(row.el.play()).then(()=>{row.primed=true;if(id===row.serial){row.el.pause();row.el.currentTime=0;row.el.muted=false}}).catch(e=>{lastError=e.name||'media unlock';row.el.muted=false}).finally(()=>row.priming=false)}}primed=true}catch(e){lastError=e.name||'media setup'}}
function webPlay(channel,k,vol,sample){const ctx=context();if(!ctx||ctx.state!=='running'||active.size>=14)return false;try{const src=ctx.createBufferSource(),g=ctx.createGain();const b=sample&&decoded.get(sample);src.buffer=b||synth(ctx,k);g.gain.value=vol;src.connect(g).connect(ctx.destination);active.add(src);src.onended=()=>{active.delete(src);src.disconnect();g.disconnect()};src.start();lastRoute=b?'WebAudio sample':'WebAudio PCM';lastChannel=channel;return true}catch(e){lastError=e.name||'WebAudio';return false}}
function mediaPlay(channel,k,vol,sample){try{const p=pool(channel),row=p.rows[p.i++%p.rows.length],el=row.el,id=++row.serial;const src=sample&&samplePaths[sample]?new URL(samplePaths[sample],document.baseURI).href:wavURL(k);el.muted=false;el.volume=Math.min(1,vol);if(el.src!==src)el.src=src;else el.currentTime=0;
const fallback=()=>{if(id!==row.serial||!sound15)return;const wav=wavURL(k);if(el.src!==wav){el.src=wav;Promise.resolve(el.play()).then(()=>{lastRoute='HTMLAudio PCM';lastChannel=channel;lastError=''}).catch(e=>{lastError=e.name||'media fallback';webPlay(channel,k,vol,sample)})}else webPlay(channel,k,vol,sample)};
Promise.resolve(el.play()).then(()=>{lastRoute=sample?'HTMLAudio sample':'HTMLAudio PCM';lastChannel=channel;lastError=''}).catch(e=>{lastError=e.name||'media play';fallback()});return true}catch(e){lastError=e.name||'media';return webPlay(channel,k,vol,sample)}}
function play(channel,k,vol,sample=null,interval=45){if(!sound15)return false;const now=performance.now();if(now-(last.get(channel)??-10000)<interval)return false;last.set(channel,now);if(ios)return mediaPlay(channel,k,vol,sample);return webPlay(channel,k,vol,sample)||mediaPlay(channel,k,vol,sample)}
const base=w=>typeof wbase30==='function'?wbase30(w):w;
function meleeType(w){const k=base(w);return k==='fist'||k==='glove'?'punch':k==='hammer'||k==='lionhammer'?'heavy':k==='staff'||k==='book'||k==='tentacle'?'magic':'blade'}
function contact(w,heavy=false){const k=base(w),t=meleeType(w),sample=k==='fist'||k==='glove'?k:null;return play('basic-hit',heavy?'heavy':t==='punch'?'punch':'hit',sample ? .95 : heavy ? .65 : .48,sample,42)}
const previousStrike=strike;strike=function(i){if(sound15&&!gun()){const k=base(weapon),t=meleeType(weapon);play('swing',t==='punch'||t==='heavy'?'swing':t,t==='punch'?.25:.31,t==='blade'?'sword':t==='heavy'?'hammer':null,35)}return previousStrike.apply(this,arguments)};
const previousGun=playGun15;playGun15=function(w){if(!sound15)return;const k=base(w);if(!ios&&(k==='rifle'||w==='waterGun')&&audio15?.state==='running')return previousGun.apply(this,arguments);if(!play('gun','shot',k==='sniper'?.7:.5,k==='sniper'?'sniper':'pistol',25)&&audio15?.state!=='running')return previousGun.apply(this,arguments)};
const previousBasic=hitBasic;hitBasic=function(d,e,a,dx,dy,index,profile,heavy,finisher){const n=e?.amounts?.length||0;const ok=previousBasic.apply(this,arguments);if(ok&&e?.amounts?.length>n&&e.amounts.at(-1)>0)contact(e.weapon||weapon,heavy||finisher);return ok};
const previousSkill=skillHit;skillHit=function(d,num){const before=d?.hp;const ok=previousSkill.apply(this,arguments);if(num>0&&d?.hp<before)play('skill-hit','hit',.32,null,75);return ok};
const previousAuto=autoHit14;autoHit14=function(d,num){const before=d?.hp;const result=previousAuto.apply(this,arguments);if(num>0&&d?.hp<before)play('auto-hit','hit',.14,null,120);return result};
const previousDamage=skillDamageToPlayer;skillDamageToPlayer=function(){const n=previousDamage.apply(this,arguments);if(n>0)play('hurt','hurt',.45,null,85);return n};
const previousCast=castSkill;castSkill=function(){const ok=previousCast.apply(this,arguments);if(ok)play('cast','cast',.24,null,90);return ok};
function mute(){for(const src of active)try{src.stop()}catch{}active.clear();for(const p of mediaPools.values())for(const row of p.rows){row.serial++;row.el.pause()}}
window.CombatAudio31={test(){if(!sound15)return false;unlock();last.delete('basic-hit');return contact('fist',false)},status:()=>({enabled:sound15,ios,context:audio15?.state||'none',lastRoute,lastChannel,lastError,primed})};
window.addEventListener('click',()=>{if(!sound15)mute()});
})();