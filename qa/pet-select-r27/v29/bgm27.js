// v28 — revised music assignments, one music player, no live account changes.
(()=>{
 const tracks={lobby:{src:'assets/bgm/lobby.mp3',gain:0.263},battle:{src:'assets/bgm/battle.mp3',gain:0.380},school:{src:'assets/bgm/wave01-10.mp3',gain:1},arena:{src:'assets/bgm/wave11-20.mp3',gain:0.224},port:{src:'assets/bgm/wave31-40.mp3',gain:0.128}}; // port = 부산항 31~40웨이브 (gain: 다른 곡과 같은 크기로 들리게 맞춤)
 let audio;
 function makeAudio(){audio?.pause();audio?.remove();audio=document.createElement('audio');audio.id='bgm27';audio.loop=true;audio.preload='none';audio.hidden=true;audio.addEventListener('error',()=>{if(key)error='MP3 로드 실패';});document.body.append(audio);}
 // iOS 는 audio.volume 을 무시해 배경음악이 항상 100% 로 나와 타격음을 덮는다 → 그 기기에서만 WebAudio gain 으로 크기를 조절한다 (2026-12-15)
 const volumeLocked=(()=>{const t=document.createElement('audio');t.volume=.5;return t.volume!==.5;})();
 let gain=null,gainCtx=null;
 function route(){if(!volumeLocked||!window.Sfx33?.canRoute)return;const a=window.Sfx33.context();if(!a||a.state!=='running'||gainCtx===a)return;if(gainCtx){makeAudio();key=null;playingRequest=null;}try{const g=a.createGain();a.createMediaElementSource(audio).connect(g).connect(a.destination);gain=g;gainCtx=a;}catch(_){gain=null;}}
 let volume=.8, enabled=true, unlocked=false, key=null, playingRequest=null, error='', serial=0;
 makeAudio();
 try{const v=JSON.parse(localStorage.getItem('juyeop.qa.bgm27')||'null');if(v&&Number.isFinite(v.volume)){volume=Math.min(1,Math.max(0,v.volume));enabled=v.enabled!==false;}}catch(_){}
 function save(){try{localStorage.setItem('juyeop.qa.bgm27',JSON.stringify({volume,enabled}));}catch(_){}}
 function scene(){if(window.StoryAudio31?.active())return null;const m=window.menuQA21?.get();if(!m)return null;if(m.open)return m.screen==='title'?null:'lobby';if(!m.hasBattle||enemyFailed||ended14||(enemyMode.startsWith('raid_')&&enemyPause))return null;if(enemyMode.startsWith('raid_'))return 'battle';if(enemyMode==='wave'){const w=refWave17(waveNo);return w<=10?'school':w<=20?'arena':w<=30?'battle':'port'};return null;}
 function applyVolume(){const v=volume*(tracks[key]?.gain||1);audio.volume=v;if(gain)gain.gain.value=v;}
 function sync(){route();const next=scene();if(next!==key){serial++;playingRequest=null;audio.pause();key=next;error='';if(key){audio.src=tracks[key].src;applyVolume();audio.load();}else{audio.removeAttribute('src');audio.load();}}else applyVolume();if(!key||!enabled||!volume||document.hidden||!unlocked){audio.pause();return;}if(!audio.paused||playingRequest||error)return;let id=serial;try{let p=audio.play();playingRequest=p;if(p)p.then(()=>{if(id!==serial)return;playingRequest=null;if(!enabled||!volume||document.hidden||!scene())audio.pause();}).catch(e=>{if(id!==serial)return;playingRequest=null;if(e.name!=='AbortError')error=e.name||'재생 실패';});}catch(e){error=e.name||'재생 실패';}}
 function gesture(){unlocked=true;error='';sync();}
 document.addEventListener('click',gesture);document.addEventListener('keydown',gesture);document.addEventListener('visibilitychange',sync);window.addEventListener('pagehide',()=>audio.pause());window.addEventListener('pageshow',sync);
 setInterval(sync,150);
 function controls(parent,cls='settingsRow15'){if(!parent||parent.querySelector('[data-bgm27]'))return;let row=document.createElement('div');row.className=cls;row.dataset.bgm27='1';row.style.cssText='display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:5px 0';row.innerHTML='<b>배경음악</b><button type="button" data-bgm-toggle></button><input aria-label="배경음악 음량" type="range" min="0" max="100" step="5" style="max-width:135px;flex:1"><output></output>';let b=row.querySelector('button'),r=row.querySelector('input'),o=row.querySelector('output');function update(){b.textContent=enabled?'ON':'OFF';r.value=Math.round(volume*100);o.textContent=Math.round(volume*100)+'%';}b.onclick=()=>{enabled=!enabled;save();update();gesture();};r.oninput=()=>{volume=Number(r.value)/100;save();update();gesture();};update();parent.append(row);}
 // Menu settings re-render dynamically. Observe only this body to avoid combat HUD churn.
 let menu=document.getElementById('menu21');let body=menu?.querySelector('.body21')||menu;const observer=new MutationObserver(()=>{if(window.menuQA21?.screen()==='settings')controls(menu.querySelector('.settings22'),'bgmSettings27');});if(body)observer.observe(body,{childList:true,subtree:true});
 const original=showSettings15;showSettings15=function(){original.apply(this,arguments);if(!ui('modal14').hidden&&ui('title14').textContent==='전투 설정')controls(ui('choices14'));};ui('settings14').onclick=showSettings15;ui('pause14btn').onclick=showSettings15;
 window.bgm27={get:()=>({track:key,src:audio.getAttribute('src'),paused:audio.paused,loop:audio.loop,volume,actualVolume:gain?gain.gain.value:audio.volume,routed:!!gain,enabled,unlocked,error,readyState:audio.readyState,currentTime:audio.currentTime,duration:audio.duration}),sync,controls};
})();
