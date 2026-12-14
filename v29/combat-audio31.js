// Shared combat SFX. No damage, timing or input changes.
(()=>{
'use strict';
const decoded=new Map(),loading=new Set(),last=new Map(),generated=new Map(),active=new Set();
const samplePaths={fist:'assets/sounds/punch-001.flac',glove:'assets/sounds/boxer-custom.mp3',sword:'assets/weapon-feedback/sword.flac',hammer:'assets/weapon-feedback/hammer.flac',pistol:'assets/weapon-feedback/pistol.flac',sniper:'assets/weapon-feedback/sniper.flac'};
function context(){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;if(!audio15||audio15.state==='closed')audio15=new AC();return audio15}catch{return null}}
function preload(ctx){for(const [key,path] of Object.entries(samplePaths)){if(decoded.has(key)||loading.has(key))continue;loading.add(key);fetch(path).then(r=>{if(!r.ok)throw Error('sfx HTTP '+r.status);return r.arrayBuffer()}).then(b=>ctx.decodeAudioData(b)).then(b=>decoded.set(key,b)).catch(()=>{}).finally(()=>loading.delete(key));}}
function unlock(){if(!sound15)return;const ctx=context();if(!ctx)return;if(ctx.state!=='running')ctx.resume().catch(()=>{});if(!preloaded){preloaded=true;preload(ctx)}}
let preloaded=false;
for(const ev of ['pointerdown','touchend','keydown','click'])window.addEventListener(ev,unlock,{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&sound15&&audio15?.state==='suspended')audio15.resume().catch(()=>{})});
function synth(ctx,k){const id=k+':'+ctx.sampleRate;if(generated.has(id))return generated.get(id);
const dur={swing:.095,blade:.13,magic:.14,shot:.105,punch:.11,heavy:.16,hit:.075,hurt:.15,cast:.15}[k]||.10;
const n=Math.ceil(ctx.sampleRate*dur),b=ctx.createBuffer(1,n,ctx.sampleRate),a=b.getChannelData(0);let low=0,phase=0,seed=2911;
for(let i=0;i<n;i++){let t=i/ctx.sampleRate,f=t/dur;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const noise=seed/2147483648-1;low+=.16*(noise-low);let freq=k==='magic'||k==='cast'?490+550*f:k==='hurt'?145-70*f:k==='heavy'?115-45*f:k==='punch'?185-95*f:240-140*f;phase+=2*Math.PI*freq/ctx.sampleRate;
let v=k==='swing'||k==='blade'?(noise-low)*Math.sin(Math.PI*f)*(k==='blade'?.8:.48):k==='magic'||k==='cast'?(Math.sin(phase)*.55+(noise-low)*.18)*Math.exp(-4*f):k==='shot'?(.85*noise+.15*Math.sin(phase))*Math.exp(-8*f):(.65*low+.37*Math.sin(phase)+.25*noise*Math.exp(-12*f))*Math.exp(-5*f);
a[i]=v*Math.min(1,t*900,(dur-t)*300);}
generated.set(id,b);return b}
function play(channel,k,vol,sample=null,interval=45){if(!sound15)return false;const ctx=context();if(!ctx||ctx.state!=='running')return false;const now=performance.now();if(now-(last.get(channel)??-10000)<interval||active.size>=14)return false;try{const src=ctx.createBufferSource(),g=ctx.createGain();const b=sample&&decoded.get(sample);src.buffer=b||synth(ctx,k);g.gain.value=vol;src.connect(g).connect(ctx.destination);active.add(src);src.onended=()=>{active.delete(src);src.disconnect();g.disconnect()};src.start();last.set(channel,now);return true}catch{return false}}
const base=w=>typeof wbase30==='function'?wbase30(w):w;
function meleeType(w){const k=base(w);return k==='fist'||k==='glove'?'punch':k==='hammer'||k==='lionhammer'?'heavy':k==='staff'||k==='book'||k==='tentacle'?'magic':'blade'}
function contact(w,heavy=false){const k=base(w),t=meleeType(w),sample=k==='fist'||k==='glove'?k:null;return play('basic-hit',heavy?'heavy':t==='punch'?'punch':'hit',sample ? .66 : heavy ? .38 : .31,sample,42)}
const previousStrike=strike;strike=function(i){if(sound15&&!gun()){const k=base(weapon),t=meleeType(weapon);play('swing',t==='punch'||t==='heavy'?'swing':t,t==='punch'?.25:.31,t==='blade'?'sword':t==='heavy'?'hammer':null,35)}return previousStrike.apply(this,arguments)};
const previousGun=playGun15;playGun15=function(w){if(!sound15)return;const k=base(w);if(k==='rifle'||w==='waterGun')return previousGun.apply(this,arguments);if(!play('gun','shot',k==='sniper'?.7:.5,k==='sniper'?'sniper':'pistol',25)&&audio15?.state!=='running')return previousGun.apply(this,arguments)};
const previousBasic=hitBasic;hitBasic=function(d,e,a,dx,dy,index,profile,heavy,finisher){const n=e?.amounts?.length||0;const ok=previousBasic.apply(this,arguments);if(ok&&e?.amounts?.length>n&&e.amounts.at(-1)>0)contact(e.weapon||weapon,heavy||finisher);return ok};
const previousSkill=skillHit;skillHit=function(d,num){const before=d?.hp;const ok=previousSkill.apply(this,arguments);if(num>0&&d?.hp<before)play('skill-hit','hit',.32,null,75);return ok};
const previousAuto=autoHit14;autoHit14=function(d,num){const before=d?.hp;const result=previousAuto.apply(this,arguments);if(num>0&&d?.hp<before)play('auto-hit','hit',.14,null,120);return result};
const previousDamage=skillDamageToPlayer;skillDamageToPlayer=function(){const n=previousDamage.apply(this,arguments);if(n>0)play('hurt','hurt',.45,null,85);return n};
const previousCast=castSkill;castSkill=function(){const ok=previousCast.apply(this,arguments);if(ok)play('cast','cast',.24,null,90);return ok};
function mute(){for(const src of active)try{src.stop()}catch{}active.clear()}
window.addEventListener('click',()=>{if(!sound15)mute()});
})();