(()=>{
const D=window.StoryAudioData31,root=path=>new URL('../'+path,document.baseURI).href;
let session=0,scene=0,timers=[],playing=new Set(),bgm=null,active=false,talking=0,utterances=new Set(),ctx=null;
const enabled=()=>typeof sound15==='undefined'||sound15,buffers=new Map();
function context(){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;ctx=typeof audio15!=='undefined'&&audio15?.state!=='closed'&&audio15?audio15:ctx||new AC();return ctx}catch{return null}}
function warm(path){if(!path||buffers.has(path))return;try{const a=context();if(a)buffers.set(path,fetch(root(path)).then(r=>{if(!r.ok)throw Error('audio');return r.arrayBuffer()}).then(b=>a.decodeAudioData(b)).catch(()=>null))}catch{}}
function later(fn,sec){const a=session,b=scene;timers.push(setTimeout(()=>{if(a===session&&b===scene)fn()},Math.max(0,sec*1000)))}
function stopScene(){scene++;timers.forEach(clearTimeout);timers=[];for(const item of playing)item.stop();playing.clear();try{window.speechSynthesis?.cancel()}catch{}utterances.clear();talking=0}
function stopBgm(){bgm?.stop();bgm=null}
function media(path,vol,loop,done,alive){let finished=false;const end=()=>{if(finished)return;finished=true;done?.()};let el,node,g,stopped=false;
const item={stop(){stopped=true;try{el?.pause();if(el)el.currentTime=0;node?.stop();g?.disconnect()}catch{}end()}};
if(!enabled()||!path){end();return item}
const fallback=async()=>{try{const a=context();warm(path);const buf=await buffers.get(path);if(stopped||!alive())return;if(!buf||!a||a.state!=='running'){end();return}node=a.createBufferSource();g=a.createGain();node.buffer=buf;node.loop=loop;g.gain.value=vol;node.connect(g).connect(a.destination);node.onended=end;node.start()}catch{end()}};
try{el=new Audio(root(path));el.preload='auto';el.playsInline=true;el.loop=loop;el.volume=vol;el.onended=end;let tried=false;const fail=()=>{if(tried||stopped||!alive())return;tried=true;fallback()};el.onerror=fail;Promise.resolve(el.play()).catch(fail)}catch{fallback()}
return item}
function speak(v){if(!enabled())return;const [,who,text,path]=v,a=session,b=scene,alive=()=>active&&a===session&&b===scene;talking++;let done=false;const end=()=>{if(done)return;done=true;if(alive())talking=Math.max(0,talking-1)};
if(path){playing.add(media(path,.9,false,end,alive));return}
try{const cfg=D.voices[who]||{},s=window.speechSynthesis;if(!s||!window.SpeechSynthesisUtterance){end();return}const u=new SpeechSynthesisUtterance(text);u.lang='ko-KR';const voices=s.getVoices().filter(x=>x.lang.toLowerCase().startsWith('ko'));const hint=cfg.gender==='m'?/male|남성|injoon|minho|hyunsu|gookmin|jinho/i:cfg.gender==='f'?/female|여성|yuna|sunhi|heami|sora/i:null;const voice=(hint&&voices.find(x=>hint.test(x.name)))||voices[0];if(voice)u.voice=voice;u.pitch=cfg.pitch??1;u.rate=cfg.rate??1;u.volume=.9;u.onend=u.onerror=()=>{utterances.delete(u);end()};utterances.add(u);s.speak(u);later(end,5+text.length*.25)}catch{end()}}
function begin(data){stop();active=true;session++;try{context()?.resume().catch(()=>{});window.speechSynthesis?.getVoices()}catch{}if(data?.scenes){warm(D.bgm.src);for(const s of data.scenes){for(const [,id] of s.sfx||[])warm(D.sfx[id]?.src);for(const v of s.voice||[])if(v[3])warm(v[3])}}window.bgm27?.sync()}
function show(s){stopScene();if(!enabled()){stopBgm();return}const a=session,b=scene;const alive=()=>active&&a===session&&b===scene;if(s.bgm==='play'){if(!bgm)bgm=media(D.bgm.src,D.bgm.vol*(window.bgm27?.get()?.volume??.8),true,null,()=>active&&session===a)}else stopBgm();for(const [at,id] of s.sfx||[])later(()=>{const def=D.sfx[id];if(def)playing.add(media(def.src,def.vol,false,null,alive))},at);for(const v of s.voice||[])later(()=>speak(v),v[0])}
function stop(){stopScene();stopBgm();active=false;session++;window.bgm27?.sync()}
window.StoryAudio31={begin,show,stop,busy:()=>talking>0,active:()=>active};
window.DaegeonCutsceneAudio=()=>{const a=context();return a?{ctx:a,master:a.destination}:null};
window.DaegeonStoryVoiceVolume=()=>enabled()?.9:0;
window.DaegeonCutsceneSpeak=u=>window.speechSynthesis?.speak(u);
})();