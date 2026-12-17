// r14: one snapshot per completed stage. Keep lifetime timers used by card effects intact.
window.Classic35=(()=>{
 const actor=()=>QAActor.active, data=()=>window.Save26?.get(), active=()=>enemyMode==='wave'&&!window.StoryRun30?.active?.();
 const cfg={cap:30,perLevel:0.005,rageAt:60,rageDamage:1.25};
 function progress(id=actor()){
   let xp=Math.max(0,Math.floor(+data()?.heroXP35?.[id]||0)),level=1;
   while(level<cfg.cap&&xp>=level*5){xp-=level*5;level++}
   return {level,xp,next:level===cfg.cap?0:5*level,mul:1+(level-1)*cfg.perLevel};
 }
 const mul=id=>progress(id).mul;
 function gear(id=actor()){
   const s=data(),W=window.Wear27,worn=W?.equipped(id)||{},item=s?.bag.find(i=>i.id===s.equip[id]);
   const base=['daegeon','gyeongchan'].includes(id)?'기본 발차기':'맨주먹';
   return ['weapon','armor','shoes','accessory'].map((key,i)=>{
     const it=i?worn[key]:item;
     return {slot:W?.SLOT_NAMES?.[key]||['무기','방어구','신발','장신구'][i],name:it?(i?W.def(it)?.name:names[it.type])||'이름 미확인':i?'미장착':base,
       grade:it?W.GRADES[it.grade]:i?'':'기본',plus:it?Number(it.lv)||0:null};
   });
 }
 const label=v=>v.name+(v.plus==null?'':' · '+v.grade+' +'+v.plus);
 function info(id){
   const q=progress(id);
   return 'Lv.'+q.level+' '+(q.next?'EXP '+q.xp+'/'+q.next:'MAX')+' · 공격·체력 +'+((q.level-1)*.5)+'%';
 }
 let stage=0,seconds=0,lastClear=null,finished=false;
 const rage=()=>active()&&stage===waveNo&&!finished&&seconds>=cfg.rageAt;
 function cardList(){
   return Object.entries(levels14).filter(([,l])=>l>0).map(([id,l])=>{
     const a=card16.get(id)||cards14.find(x=>x.id===id);
     return {id,label:(a?.name||id)+' Lv.'+l,aux:/^(core_|strike_|qa_turret)/.test(id)||['attack','core','strike'].includes(a?.category)||a?.category==='evo'&&type16(a)==='attack'};
   });
 }
 function snapshot(){
   const equipment=gear(),cards=cardList();
   return {v:35,actor:actor(),level:progress().level,stage:waveNo,ms:Math.round(seconds*1000),weapon:equipment[0].name,gear:equipment,aux:cards.filter(a=>a.aux).map(a=>a.label),cards:cards.map(a=>a.label)};
 }
 function start(){stage=waveNo;seconds=0;finished=false}
 function reset(){lastClear=null;start()}
 function clear(){
   if(!active()||enemyFailed||finished&&stage===waveNo)return;
   if(stage!==waveNo)start();
   lastClear=snapshot();finished=true;
 }
 function kit(n){return lastClear && (n==null||lastClear.stage===n)?lastClear:snapshot()}
 let resumed=false;
 document.addEventListener?.('visibilitychange',()=>{resumed=true});
 function tick(dt){
   if(resumed){resumed=false;return}
   if(!active()||document.hidden||ended14||enemyFailed||enemyPause||pause14||exit14||travel17||window.menuQA21?.get?.()?.open)return;
   if(stage!==waveNo)start();
   if(finished||pending14||enemyKills>=enemyGoal&&(!bossKindAt18(waveNo)||boss18?.hp<=0))return;
   seconds+=Math.max(0,dt);
   if(Math.abs(seconds-cfg.rageAt)<1e-7)seconds=cfg.rageAt;
 }
 function award(n){
   if(!n||!active()||window.QAMode?.on||!data())return '';
   const id=actor(),old=progress(id).level,xp=(data().heroXP35||={});
   xp[id]=Math.min(2175,(Number(xp[id])||0)+n);
   const now=progress(id).level;
   return now>old?' · Lv.'+old+' → Lv.'+now:old<cfg.cap?' · EXP +'+n:' · Lv.30 MAX';
 }
 function fmt(ms){if(!Number.isFinite(ms))return '시간 미기록';const s=Math.floor(ms/1000);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')+'.'+Math.floor(ms%1000/100)}
 const oldShow=show14;show14=function(){clear();return oldShow.apply(this,arguments)};
 const oldAdvance=advance14;advance14=function(){if(active()&&!finished)clear();const r=oldAdvance.apply(this,arguments);start();return r};
 const oldDamage=skillDamageToPlayer;skillDamageToPlayer=function(n){return oldDamage.call(this,rage()?n*cfg.rageDamage:n)};
 return {cfg,progress,gear,label,info,kit,award,mul,reset,tick,rage,fmt,clear,clock:()=>stage===waveNo?seconds:0};
})();
