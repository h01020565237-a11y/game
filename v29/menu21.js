// v22: title -> lobby -> management/mode preparation; same-screen equipment comparison.
(()=>{
const root=document.createElement('section');root.id='menu21';root.hidden=true;root.innerHTML=`<div class="shell21"><div id="titleGate22" hidden></div><div class="top21"><button class="btn21" id="back21" aria-label="뒤로가기">← 뒤로</button><h2 id="title21">주엽공고</h2><span class="tag21">주엽공고</span></div><nav class="tabs21" id="tabs21"></nav><div class="content21" id="content21"></div><div id="notice21" class="notice21" aria-live="polite"></div><div id="prepareAction24" hidden></div><div class="faceNav22" id="faceNav22" hidden><button type="button" class="faceArrow22" id="facePrev22" aria-label="이전 캐릭터 목록">‹</button><div class="faces21" id="faces21" role="group" aria-label="캐릭터 목록"></div><button type="button" class="faceArrow22" id="faceNext22" aria-label="다음 캐릭터 목록">›</button></div></div>`;document.body.append(root);
const $=id=>document.getElementById(id),aName=id=>QAActor.names[id].split(' (')[0],pic=(type,k)=>`assets/menu21/${type}_${k}.png`,wp=k=>window.WeaponRenew36?.icon(k)||(k==='fist'?'assets/controls/v15/fist.svg':pic('weapon',k)),actorIds=Object.keys(QAActor.names).filter(k=>k!=='jichan');let screen='title',detail='fist',filter='all',busy=false,previewTime=0,previewReq=0,previousPause=false,hasBattle=false,mode='wave',equipOrigin='lobby',showAll=false;const equipped={};let selectedActor=QAActor.active, launchToken=0, loadJob=null;let history23=[],previousModal24=true;const liveStory23='https://h01020565237-a11y.github.io/game/index.html';
root.insertAdjacentHTML('beforeend','<div id="dialog26" hidden></div>');
// Compact character management actions and readable craft preview.
const compactGearStyle31=document.createElement('style');
compactGearStyle31.textContent=`
#menu21 .charCard28 .manageCompact31{display:flex;flex:none;flex-wrap:nowrap;gap:5px;margin-top:5px}
#menu21 .charCard28 .manageCompact31 .manage28{flex:1 1 0;min-width:0;width:auto;min-height:30px;height:auto;margin:0;padding:5px 4px;font-size:13px!important;letter-spacing:0;white-space:nowrap;line-height:1.2}
#menu21 .charCard28 .cardBody28{min-height:0;overflow-y:auto}
#menu21 .craftSide27 .craftStats31{background:#fff3;border:1px solid currentColor;border-radius:4px;padding:5px 7px;margin:5px 0;display:grid;gap:2px}
#menu21 .craftSide27 .craftStats31>strong{font-size:12px;margin-bottom:2px}
#menu21 .craftSide27 .craftStats31 .stat21{font-size:12px;gap:4px;padding:2px 0}
#menu21 .craftSide27 .craftStats31 .stat21 span{white-space:normal}
#menu21 .settingsTabs31{grid-column:1/-1;display:flex;gap:10px;align-items:center;flex-wrap:nowrap}
#menu21 .settingsTabs31 .btn21{flex:1;min-width:0;max-width:240px;min-height:36px;margin:0}
#menu21 .settingsPanel31,#menu21 .receiptPanel31>.card28{grid-column:1/-1;width:100%;max-width:680px;box-sizing:border-box}
#menu21 .settingsPanel31 input[type=range]{min-width:0}
#menu21 .receiptPanel31 .stat21{gap:8px;flex-wrap:wrap}
#menu21 .receiptPanel31 .stat21 b{overflow-wrap:anywhere}
#menu21 .char28{grid-template-rows:minmax(0,1fr)}
#menu21 .char28 .stage28{flex-direction:column;gap:9px;min-width:0}
#menu21 .char28 .stage28 .preview21{min-height:0;min-width:0}
#menu21 .stage28 .growth35{margin:0;position:relative}
#menu21 .stage28 .growthNote35{justify-content:space-between}
@media(max-height:500px){
 #menu21 .char28 .stage28{gap:6px}
 #menu21 .stage28 .growth35{padding:3px 6px}
 #menu21 .stage28 .growthTrack35{height:7px}
 #menu21 .stage28 .growthHead35{margin-bottom:2px}
 #menu21 .stage28 .growthNote35{margin-top:2px;font-size:10px;gap:2px 4px}
 #menu21 .stage28 .stageName28{font-size:16px;padding:0 7px;top:4px;left:6px}
}
@media(max-width:640px) and (orientation:landscape){
 #menu21 .content21 .char28{grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:8px}
}
#menu21 .growth35{flex:none;border:2px solid var(--ink29);background:#fff;padding:5px 8px;margin:0 0 7px;box-shadow:2px 2px 0 var(--ink29);color:var(--ink29);font-size:12px;line-height:1.25}
#menu21 .growthHead35{display:flex;justify-content:space-between;gap:6px;align-items:center;font-weight:900;margin-bottom:4px}
#menu21 .growthTrack35{height:10px;background:#ddd5c8;border:1.5px solid var(--ink29);overflow:hidden}
#menu21 .growthTrack35>i{display:block;height:100%;background:#68a74e}
#menu21 .growthNote35{display:flex;flex-wrap:wrap;gap:4px 10px;margin-top:4px;font-size:11px;font-weight:700}
/* Allow horizontal native touch scrolling inside the menu, with tap navigation as a fallback. */
#menu21{touch-action:auto}
#menu21 .faceNav22{display:flex;align-items:center;flex:none;min-width:0;width:100%;gap:3px;padding:0 5px}
#menu21 .faceNav22[hidden]{display:none!important}
#menu21 .faceNav22 .faces21{flex:1 1 0;min-width:0;overflow-x:auto;overflow-y:hidden;touch-action:pan-x;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain}
#menu21 .faceNav22 .faces21 button{touch-action:pan-x}
#menu21 .faceNav22 .faceArrow22{flex:0 0 32px;width:32px;min-height:42px;background:#fff;color:var(--ink29,#192431);border:2px solid currentColor;font-size:25px;font-weight:900;line-height:1;padding:0;touch-action:manipulation}
#menu21 .faceNav22 .faceArrow22:disabled{opacity:.35}
#menu21 .faces21 .faceLabel35{display:flex;flex-direction:column;gap:1px;line-height:1.12;text-align:left}
#menu21 .faces21 .faceLabel35 small{font-size:10px;font-weight:900;opacity:.9}
#choices14 .growthResult35{grid-column:1/-1;border:1px solid #8bb76b;border-radius:4px;padding:7px 9px;background:#243b2b;color:#eaf8e2;font-weight:800;line-height:1.35}
`;
document.head.append(compactGearStyle31);
const faceList22=$('faces21'),facePrev22=$('facePrev22'),faceNext22=$('faceNext22');
function syncFaceNav22(){
 const max=Math.max(0,faceList22.scrollWidth-faceList22.clientWidth);
 facePrev22.disabled=raidEntryPending||faceList22.scrollLeft<=1;
 faceNext22.disabled=raidEntryPending||faceList22.scrollLeft>=max-1;
}
function stepFaceNav22(dir){
 if(raidEntryPending)return;
 const delta=Math.max(90,Math.floor(faceList22.clientWidth*.8));
 faceList22.scrollLeft+=dir*delta;
 syncFaceNav22();
}
facePrev22.addEventListener('click',()=>stepFaceNav22(-1));
faceNext22.addEventListener('click',()=>stepFaceNav22(1));
faceList22.addEventListener('scroll',syncFaceNav22,{passive:true});
window.addEventListener('resize',syncFaceNav22);
if(typeof ResizeObserver==='function')new ResizeObserver(syncFaceNav22).observe(faceList22);
root.querySelector('.top21').insertBefore($('tabs21'),root.querySelector('.tag21'));
const liveTitle='https://h01020565237-a11y.github.io/game/assets/ui/image-003.webp';let customTitle='';
const modeInfo={story:['스토리','사건 일지 · 캐릭터 영입','플레이 가능'],wave:['웨이브','40웨이브를 넘어 무한 순환','플레이 가능'],raid:['레이드','월드 보스 전투','플레이 가능'],minigame:['미니게임','캠퍼스 러시','플레이 가능']};
const passive={donggi:'위빙',hyeongon:'동행 소환사',eunsuk:'내가 챙겨줄게',giseop:'허세 게이지',sanghun:'나 삐졌어',gyeongsu:'뒤끝 있어',jaehan:'이 정도쯤이야',jeongyong:'별로 안 아픈데',gyeongchan:'특수 상성',fallen:'배신의 기억',yungon:'성실한 사장님',jiyoung:'귀찮아…',daegeon:'난 한놈만 패!'};
const kind=k0=>{const k=window.wbase30?.(k0)||k0;return kind0(k)},kind0=k=>(['pistol','rifle','sniper'].includes(k)||k.startsWith('shuriken'))?'ranged':['staff','book'].includes(k)?'magic':'melee';const stat=(n,v)=>`<div class="stat21"><span>${n}</span><b>${v}</b></div>`;const btn=(txt,act,cls='')=>`<button type="button" class="btn21 ${cls}" data-act21="${act}">${txt}</button>`;const fmt=x=>Number.isInteger(x)?x:x.toFixed(1);const wName=(k,g)=>k==='fist'&&['daegeon','gyeongchan'].includes(selectedActor)?'기본 발차기':window.WeaponRenew36?.name(k,g)||names[k];function warn(t){$('notice21').textContent=t||'';}
// Isolated local QA inventory. No live account data is read or written.
const grades26=['일반','고급','희귀','영웅','전설','레이드'],baseAtk26=[3,6,10,15,18,25],costGold26=[100,180,300,450,650,900,1250,1700,2300,3100],costShard26=[1,2,3,5,7,10,14,19,25,32],rate26=[100,90,80,70,60,50,40,30,20,10];
const transferQA=document.querySelector('meta[name="juyeop-live-version"]')?.content==='v29-dev';
const originalProfile=(()=>{try{const p=JSON.parse(localStorage.getItem('battlelab.profile'));return p?.token&&p.nickname?p.playerId:null}catch{return null}})();
// Keep guest progress when this installation later registers. Never reuse another player's live inventory.
const liveSlot26=(()=>{
 if(transferQA)return '';
 const key='juyeop.live.slot.v1';
 try{
  const slot=JSON.parse(localStorage.getItem(key)||'null');
  if(slot?.id&&(!slot.owner||slot.owner===originalProfile)){
    if(!slot.owner&&originalProfile)localStorage.setItem(key,JSON.stringify({...slot,owner:originalProfile}));
    return slot.id;
  }
  const id=originalProfile||crypto.randomUUID();
  localStorage.setItem(key,JSON.stringify({id,owner:originalProfile}));return id;
 }catch{return originalProfile||'guest'}
})();
const store26=transferQA?'juyeop.qa.v26.inventory':'juyeop.live.inventory.v1.'+liveSlot26;
const prefsKey24='juyeop.settings.v1.'+(transferQA?'qa':liveSlot26);
try{
 const prefs=JSON.parse(localStorage.getItem(prefsKey24));
 if(typeof prefs?.auto==='boolean'&&prefs.auto!==auto)ui('auto').click();
 if(typeof prefs?.sound==='boolean')sound15=prefs.sound;
 if(typeof prefs?.crisp==='boolean')crisp20=prefs.crisp;
 if(Number.isFinite(prefs?.zoom)&&prefs.zoom>=.6&&prefs.zoom<=1.15)viewZoom15=prefs.zoom;
}catch{}
window.savePrefs24=()=>{
 try{localStorage.setItem(prefsKey24,JSON.stringify({auto,sound:sound15,zoom:viewZoom15,crisp:crisp20}));}catch{}
};
let stored26=null,valid26=true;
function current26(){try{return valid26&&localStorage.getItem(store26)===stored26}catch{return false}}
let save26={gold:transferQA?3000:0,shards:transferQA?30:0,seq:0,bag:[],equip:{}};if(transferQA)for(const k of weapons.filter(k=>k!=='fist'))save26.bag.push({id:'q'+(++save26.seq),type:k,grade:0,lv:0});
try{stored26=localStorage.getItem(store26);const raw=JSON.parse(stored26||'null');if(raw&&Array.isArray(raw.bag)&&Number.isFinite(raw.gold)&&Number.isFinite(raw.shards)&&raw.equip&&raw.bag.every(i=>weapons.includes(i.type)&&i.type!=='fist'&&Number.isInteger(i.lv)&&i.lv>=0&&i.lv<=10&&Number.isInteger(i.grade)&&i.grade>=0&&i.grade<=5))save26=raw;else if(stored26!==null)valid26=false;}catch(_){valid26=false;}
// v29: grant each new QA weapon once, preserving prior inventory, currency and dismantles.
if(transferQA&&!save26.granted29){for(const k of ['lionhammer','shurikenOld','shurikenSmooth','shurikenFire','ladle'])if(!save26.bag.some(i=>i.type===k))save26.bag.push({id:'q'+(++save26.seq),type:k,grade:0,lv:0});save26.granted29=true;persist26();}
if(transferQA){const got=new Set(save26.granted30ids||(save26.granted30?(window.WEAPONS30||[]).map(x=>x.id).filter(id=>!['tentacle','waterGun'].includes(id)):[]));let add=false;for(const x of window.WEAPONS30||[])if(!got.has(x.id)){got.add(x.id);add=true;if(!save26.bag.some(i=>i.type===x.id))save26.bag.push({id:'q'+(++save26.seq),type:x.id,grade:0,lv:0});}if(add){save26.granted30ids=[...got];save26.granted30=true;persist26();}}   // 2026-12-14 새 무기 GLB 39종(models/weapons30-meta.js) QA 지급
// 4차: persist26 은 성공 여부를 돌려준다. tx26 = 여러 변경을 한 번에 저장하고, 실패하면 메모리까지 원복 (상자·어달밤·보상 수령).
var batch26=0;   // var: persist26 은 이 줄보다 위(v29 지급)에서도 불린다
function persist26(){if(batch26)return true;try{if(!current26())return false;const data=JSON.stringify(save26);localStorage.setItem(store26,data);stored26=data;return true}catch(_){return false}}
function restore26(snap){const o=JSON.parse(snap);for(const k of Object.keys(save26))delete save26[k];Object.assign(save26,o);}
function tx26(fn){const snap=JSON.stringify(save26);batch26++;let value;try{value=fn();}catch(e){batch26--;restore26(snap);return {ok:false,error:e.message};}batch26--;if(window.__failSave30||!persist26()){restore26(snap);return {ok:false,error:'save'};}return {ok:true,value};}
// v27 비무기 장비(wear27.js): 같은 save26 의 wear 칸을 쓰고 골드·제련 조각을 공유한다.
function rollUpgrade26(lv){
 return Math.random()*100<rate26[lv]?lv+1:lv>=6?lv-1:lv;
}
window.Save26={rollUpgrade:rollUpgrade26,get:()=>save26,persist:persist26,tx:tx26,current:current26,originalProfile,transferQA,refresh:()=>{if(!root.hidden&&!busy)render()}};if(window.Wear27)Wear27.attach(window.Save26.get,persist26);if(window.Mission28)Mission28.attach(window.Save26.get,persist26);
const getItem26=id=>save26.bag.find(i=>i.id===id),itemFor26=a=>{const i=getItem26(save26.equip[a]);return i&&canEquip(a,i.type)?i:undefined;},owner26=id=>Object.keys(save26.equip).find(a=>save26.equip[a]===id&&canEquip(a,getItem26(id)?.type||'')),// 무기 규칙(WEAPON_PLAN30)이 바뀌어 못 드는 장비는 착용 안 한 것으로 본다
eligible26=i=>!!i&&!owner26(i.id)&&!i.locked&&i.grade!==5;
let detailId26=null,multi26=false,picked26=new Set(),gradeFilter26='all';let settled26=true;
let slot26='weapon',wearId27=null,craftItem27=null,craftGrade27=0,craftEx27=false;const WR=()=>window.Wear27||null;
// 4차: 어달밤 메뉴·확률·주문은 renew30.js (Renew30.SHOP / order). 윤곤은 단골 30회 영입 전까지 잠금 (QA 모드는 해제).
const locked30=k=>!!window.Renew30&&!Renew30.recruited(k);const lockMsg30=k=>window.Story30?Story30.lockMsg(k):aName(k)+'은(는) 아직 잠겨 있습니다.';
let raidBanner30=null;
function selectedWeapon(){const i=itemFor26(selectedActor);return i&&canEquip(selectedActor,i.type)?i.type:'fist';}
function remember(){// In-game debug changes never manufacture inventory items.
 if(window.StoryProps30?.held())return; // 스토리 보물상자 임시 무기는 장비에 기록하지 않음
 const id=QAActor.active;if(weapon==='fist'){delete save26.equip[id];return;}const prev=itemFor26(id);if(prev?.type===weapon)return;const it=save26.bag.find(i=>i.type===weapon&&!owner26(i.id));if(it&&canEquip(id,weapon))save26.equip[id]=it.id;}
const baseProfile26=basicProfile;
// 2026-12-14 무기 배율 (Juyeop_Gear_AI_Claude.md 1장): M = 획득 배율 × (1 + 0.05 × 강화), 맨손 1. 예전 baseAtk26 보너스 식을 대체 (중복 없음).
// 획득 배율은 아직 등급 기준값 고정 (사용자 2026-12-14: 범위 미정 → 기준값). 나중에 it.roll30 에 굴린 값을 넣으면 그 값을 쓴다.
// 기본 공격은 여기서 100%, 스킬·소환수·보조 공격은 gear-mul30.js 가 반영률을 곱한다. 반올림은 화면 표시에서만.
const wMul30=[1.2,1.3,1.52,2.0,2.33,3.0];
function weaponM30(it){if(!it||it.type==='fist')return 1;const base=Number.isFinite(it.roll30)?it.roll30:wMul30[it.grade]??1;return base*(1+.05*(it.lv||0))*(window.WeaponRenew36?.tune(it).attack||1);}
window.weaponM30=a=>{const it=itemFor26(a||QAActor.active);return it&&it.type===weapon?weaponM30(it):1;};
function itemProfile26(w,a,it){let q=baseProfile26(w,a);if(!it||it.type!==w)return q;
 const M=weaponM30(it),t=window.WeaponRenew36?.tune(it)||{speed:1,range:1};let damage=q.damage.map(x=>Math.max(1,x*M));const dur=q.dur/t.speed;return {...q,damage,dur,range:Math.round(q.range*t.range),dps:damage.reduce((a,b)=>a+b,0)/dur};}
window.weaponConfig36=(cfg,w,a)=>{const i=itemFor26(a);if(!i||i.type!==w||!window.WeaponRenew36)return cfg;const t=WeaponRenew36.tune(i);return {...cfg,dur:cfg.dur/t.speed,range:Math.round(cfg.range*t.range)}};
window.weaponStatsKey36=a=>{const i=itemFor26(a);return i?[i.id,i.type,i.grade,i.lv].join(':'):''};
window.weaponEffectItem36=(w,a)=>{const i=itemFor26(a);return i?.type===w?{type:i.type,grade:i.grade,lv:i.lv}:null};
window.weaponVisualItem36=w=>window.weaponEffectItem36(w,QAActor.active);
window.weaponPetBonus36=a=>window.WeaponRenew36?.petBonus(itemFor26(a),a)||{};
window.weaponStatsSource36=a=>window.WeaponRenew36?.stat(itemFor26(a),a)||{};
basicProfile=function(w=weapon,a=QAActor.active){return itemProfile26(w,a,itemFor26(a));};
const resultBefore26=result14;result14=function(title){let note='',growthText='';if(!settled26&&enemyMode==='wave'&&!window.StoryRun30?.active()){save26.gold+=Math.max(0,Math.floor(gold14));settled26=true;
 // v27: 클리어한 웨이브만 정산 (마지막 웨이브 완료면 전부, 쓰러지면 진행 중이던 웨이브 제외)
 let cleared=/웨이브 완료/.test(title)?lastWave17():Math.max(0,waveNo-1);
 if(window.Wear27)note=Wear27.settleWave(cleared,typeof stat16!=='undefined'?stat16.materials:{});
 window.Mission28?.onWaveEnd(cleared);
 if(cleared>0&&!window.QAMode?.on)save26.bestClear39=Math.max(save26.bestClear39||0,cleared);
 window.Renew30?.recordWave(cleared);
 if(cleared && window.Classic35){
   const k=Classic35.kit(cleared);
   note+=' · W'+cleared+' '+Classic35.fmt(k.ms);
   const before=Classic35.progress(),earned=Classic35.award(cleared),after=Classic35.progress();
   if(earned){const actual=before.next?Math.min(cleared,Array.from({length:Classic35.cfg.cap-before.level},(_,i)=>(before.level+i)*5).reduce((a,b)=>a+b,0)-before.xp):0;growthText='획득 경험치 +'+Math.max(0,actual)+(after.level>before.level?' · 레벨업 Lv.'+before.level+' → Lv.'+after.level:' · Lv.'+after.level)+(after.next?' · EXP '+after.xp+'/'+after.next:' MAX');}
 }
 if(!persist26()){note+=' · 저장 실패';if(growthText)growthText+=' (저장 실패)';}}let r=resultBefore26(title);if(note)ui('choices14').textContent+=' · '+note;if(growthText)ui('choices14').textContent+=' · '+growthText;return r;};
const svg26={home:'<path d="M3 10 12 3l9 7v11h-6v-7H9v7H3z"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3"/><circle cx="12" cy="12" r="8"/>',notice:'<path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h5"/>',event:'<rect x="3" y="9" width="18" height="12" rx="1"/><path d="M2 5h20v4H2zM12 5v16M12 5C4 5 5 0 9 2l3 3c8 0 7-5 3-3z"/>',character:'<circle cx="12" cy="7" r="4"/><path d="M4 22v-4a8 8 0 0 1 16 0v4z"/>',equipment:'<path d="m3 3 5 1 13 13-4 4L4 8zM14 14l-4 4M21 3l-5 1-5 5M3 21l5-1 3-3"/>',gold:'<circle cx="12" cy="12" r="9"/><path d="M14 8h-3a2 2 0 1 0 0 4h2a2 2 0 1 1 0 4h-3M12 6v12"/>',shard:'<path d="m12 2 7 7-5 13-9-9zM12 2l2 20M5 13l14-4"/>',gem:'<path d="m3 8 4-5h10l4 5-9 13zM3 8h18M7 3l5 18 5-18"/>',book:'<path d="M4 4h7a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-7a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h7z"/>',mission:'<path d="M9 4H6v18h12V4h-3M9 3h6v4H9zM8 12l2 2 4-4M9 17h5"/>'};
const icon26=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${svg26[k]}</svg>`;
const ib26=(k,n,a)=>`<button class="icon26" data-act21="${a}" title="${n}" aria-label="${n}">${icon26(k)}<small>${n}</small></button>`;
const wallet26=()=>`<div class="wallet26"><span title="골드">${icon26('gold')}<small>골드</small><b>${save26.gold.toLocaleString()}</b></span><span title="제련 조각">${icon26('shard')}<small>제련 조각</small><b>${save26.shards.toLocaleString()}</b></span><span class="gem26" title="월드 레이드 보석">${icon26('gem')}<small>보석</small><b>${(save26.gems||0).toLocaleString()}</b></span></div>`;
// blocked=true: 확인 버튼을 보이되 눌리지 않게 (재화 부족 등). 클릭 처리기는 b.disabled 를 무시한다.
function dialog26(title,body,action=null,blocked=false){let d=$('dialog26');d.innerHTML=`<article role="dialog" aria-modal="true" aria-label="${title}"><h3>${title}</h3><div class="dialogBody26">${body}</div><footer>${btn(action?'취소':'닫기','dialogClose')}${action?btn('확인',action,'gold21').replace('<button ',blocked?'<button disabled ':'<button '):''}</footer></article>`;d.hidden=false;}
// 재화 행: 보유 / 필요, 부족하면 빨강 (short27)
const costRow30=(n,have,need)=>`<div class="stat21 ${have>=need?'':'short27'}"><span>${n} (보유 / 필요)</span><b>${have.toLocaleString()} / ${need.toLocaleString()}</b></div>`;
function currentTip26(){let w=selectedWeapon(),q=basicProfile(w,selectedActor),i=itemFor26(selectedActor);dialog26(wName(w,i?.grade)+(i?' +'+i.lv:''),`${stat('등급',i?grades26[i.grade]:'기본 공격')}${stat('DPS',q.dps.toFixed(1))}${stat('사거리',q.range+' px')}${stat('최대 대상',q.maxTargets+'명')}${stat('공격 주기',q.dur.toFixed(2)+'초')}`);}
let raidEntryPending=false;
function raidEntryNotice(){
  const box=document.createElement('div');
  box.setAttribute('role','status');
  box.style.cssText='position:fixed;inset:0;z-index:9700;display:grid;place-content:center;text-align:center;background:rgba(12,12,18,.84);color:white;font:600 16px/1.7 system-ui;touch-action:none';
  box.innerHTML='<strong style="font-size:22px">월드 레이드 입장 중…</strong><span>캐릭터를 준비하고 있어요.</span>';
  document.body.append(box);
  return box;
}
function cancelLaunch(){if(raidEntryPending)return;if(busy){launchToken++;busy=false;warn('');}}
function titleGate(){let t=$('titleGate22');t.innerHTML=`<div class="titleArt22"><img id="liveTitle22" alt="기존 주엽공고 타이틀"><div id="fallback22" class="fallback22"><h1>주엽공고</h1><p>라이브 타이틀 이미지 연결 중</p><button class="btn21 gold21" data-act21="screen:lobby">TAP TO START</button><label class="localTitle22">원본 이미지 직접 선택<input id="localTitle22" type="file" accept="image/*"></label></div><button id="tap22" class="tap22" data-act21="screen:lobby" aria-label="TAP TO START" hidden></button><button id="titleSetting22" class="titleSetting22" data-act21="screen:settings" aria-label="설정" hidden></button></div>`;let im=$('liveTitle22');im.onload=()=>{im.hidden=false;$('fallback22').hidden=true;$('tap22').hidden=false;$('titleSetting22').hidden=false;};im.onerror=()=>{im.hidden=true;$('fallback22').querySelector('p').textContent='원본 타이틀을 불러오지 못했습니다. 아래에서 시작하거나 원본 파일을 선택하세요.';};im.src=customTitle||liveTitle;$('localTitle22').onchange=e=>{let f=e.target.files[0];if(f){if(customTitle)URL.revokeObjectURL(customTitle);customTitle=URL.createObjectURL(f);im.hidden=false;im.src=customTitle;}};}
const snapshot23=()=>({screen,mode,detail,filter,showAll});
function label23(s,m=mode){return ({title:'시작 화면',lobby:'로비',character:'캐릭터',equipment:'장비',prepare:modeInfo[m][0]+' 준비',battle:'전투',shop:'어달밤',events:'미션',notices:'공지사항',settings:'설정',book:'도감',raidIntro:'월드 레이드',story:'스토리'})[s]||'이전 화면';}
let book30='cards',settingsTab31='combat';
function apply23(v){screen=v.screen;mode=v.mode;detail=v.detail;filter=v.filter;showAll=v.showAll;equipOrigin=history23.at(-1)?.screen||'lobby';warn('');render();}
function back23(){if(raidEntryPending)return;cancelLaunch();let prev=history23.pop();if(prev){apply23(prev);return;}if(screen==='title')return;go(screen==='lobby'?'title':'lobby',null,true);}
function go(s,newMode=null,fresh=false){if(raidEntryPending)return;$('dialog26').hidden=true;multi26=false;picked26.clear();cancelLaunch();let m=newMode||mode;if(fresh){history23=[];}else if(s===screen&&(s!=='prepare'||m===mode)){render();return;}else if(s==='lobby'||s==='title'){history23=s==='lobby'?[{...snapshot23(),screen:'title'}]:[];}else{let existing=history23.findLastIndex(v=>v.screen===s&&(s!=='prepare'||v.mode===m));if(existing>=0){let v=history23[existing];history23=history23.slice(0,existing);apply23(v);return;}history23.push(snapshot23());}if(s==='equipment'&&screen!=='equipment'){detail=selectedWeapon();detailId26=itemFor26(selectedActor)?.id||'fist';filter='all';gradeFilter26='all';showAll=false;}apply23({screen:s,mode:m,detail,filter,showAll});}
// ── v27 비무기 장비 UI (데이터·계산은 wear27.js, 여기는 그리기와 클릭만) ──
const slotTabs27=()=>WR()?`<div class="tabs21 slots27">${['weapon','armor','shoes','accessory'].map(s=>btn(Wear27.SLOT_NAMES[s],'slot26:'+s,slot26===s?'active21':'')).join('')}</div>`:'';
const gradeCls27=i=>`g27-${i.grade}${i.owner?' ex27':''}`,wearName27=i=>Wear27.def(i).name+' +'+i.lv;
const wearImg27=(i,lv=i.lv,fx=true)=>`<img class="${fx?'fx27 ':''}${gradeCls27(i)}" style="--lv:${lv}" src="${Wear27.def(i).icon}" alt="">`;
function wearSlot27(actor,slot){const W=WR(),n={armor:'방어구',shoes:'신발',accessory:'장신구'}[slot];if(!W)return `<button class="slot26" disabled><span>—</span><small>${n}</small></button>`;let i=W.equipped(actor)[slot];return `<button class="slot26 ${i?gradeCls27(i):''}" data-act21="slot26:${slot}" aria-label="${n} ${i?wearName27(i):'비어 있음'}">${i?`<img src="${W.def(i).icon}" alt="">`:'<span>+</span>'}<small>${n}${i?' +'+i.lv:''}</small></button>`;}
function gearSummary27(actor){const W=WR();if(!W)return '';let s=W.statsFor(actor),parts=[];for(const k in W.LABEL){if(k==='hp'||k==='move')continue;let v=k==='cdr'?s.cdr:s.raw[k];if(v>0)parts.push(`${W.LABEL[k]} +${W.pct(v,1)}${W.UNSUPPORTED.has(k)?'*':''}`);}return parts.length?`<div class="note21 gearSum27">장비 · ${parts.join(' · ')}</div>`:'';}
// Local QA currency refill. Never changes the live wallet, even if called directly.
const QA_FUNDS36={gold:10000000,shards:100000,gems:100000,mats:100000,parts:10000};
function qaFundsAllowed36(){return transferQA&&window.localQA36===true&&window.QAMode?.on===true&&!!window.Wear27;}
function qaFunds36(){if(!qaFundsAllowed36())return {ok:false,error:'QA only'};const W=window.Wear27,F=QA_FUNDS36;return tx26(()=>{const floor=(v,n)=>Math.max(Number.isFinite(v)?v:0,n);save26.gold=floor(save26.gold,F.gold);save26.shards=floor(save26.shards,F.shards);save26.gems=floor(save26.gems,F.gems);const p=save26.gearParts32||=( {} );for(const g of [4,5])p[g]=floor(p[g],F.parts);const m=W.mats(),add={};for(const k of W.MATS){const n=F.mats-(Number.isFinite(m[k])?m[k]:0);if(n>0)add[k]=Math.ceil(n);}if(Object.keys(add).length&&!W.addMats(add))throw Error('materials');save26.qaFunds36=true;});}
function inventoryHead30(title,count){
 const W=window.Wear27,m=W?.mats();
 return `<div class="heading21 gearHead30"><h3>${title} <span class="muted21">${count}개</span></h3><span class="mats27" title="웨이브에서 모은 제작 재료">${W?W.MATS.map(k=>`${k} <b>${m[k]}</b>`).join(' · '):''}</span>${qaFundsAllowed36()?btn('QA 재화 충전','qaFunds36','qaOnly30'):''}${btn('공방 제작','craft27','gold21')}${btn(showAll?'착용 가능만':'전체 보기','toggle')}</div>`;
}
function upgradeState30(i,weapon){
 const c=!i?null:weapon?(i.lv<10?{gold:costGold26[i.lv],stones:costShard26[i.lv]}:null):Wear27.upgradeCost(i);
 if(!c)return {blocked:true,html:i?'<div class="upCost30">최대 강화</div>':''};
 const row=(n,have,need)=>`<span class="${have>=need?'':'short27'}" title="${n} 보유 / 필요">${n} ${have.toLocaleString()} / ${need.toLocaleString()}${have>=need?'':' 부족'}</span>`;
 return {blocked:!(save26.gold>=c.gold&&save26.shards>=c.stones),html:`<div class="upCost30">${row('골드',save26.gold,c.gold)}${row('제련 조각',save26.shards,c.stones)}</div>`};
}
function renderWear27(el,actor,an){const W=Wear27,slot=slot26,sn=W.SLOT_NAMES[slot],cur=W.equipped(actor)[slot];
 let list=W.bag().filter(i=>W.def(i).slot===slot&&(gradeFilter26==='all'||String(i.grade)===gradeFilter26)&&(showAll||W.canWear(actor,i)));
 list.sort((a,b)=>(b===cur)-(a===cur)||b.grade-a.grade||b.lv-a.lv||a.item.localeCompare(b.item));
 if(!list.some(i=>i.id===wearId27))wearId27=(cur&&list.includes(cur)?cur.id:list[0]?.id)||null;
 const it=W.inst(wearId27),d=it&&W.def(it),before=W.statsFor(actor),after=it?W.statsFor(actor,{slot,item:it}):before;
 const worn=it?W.wearer(it.id):null,same=!!it&&cur?.id===it.id,can=!!it&&W.canWear(actor,it)&&(!worn||worn===actor);
 let keys=[W.MAIN[slot]];for(const x of [cur,it])if(x&&!keys.includes(W.def(x).effect))keys.push(W.def(x).effect);
 const val=(s,k)=>['hp','move','cdr'].includes(k)?s[k]:['def','lowHpDef','rangedDef'].includes(k)?Math.min(s.raw[k],W.CAPS.defense):['skill','basic','melee','elite','mob'].includes(k)?Math.min(s.raw[k],W.CAPS.direct):s[k];
 const row=k=>{let a=val(before,k),b=val(after,k),dl=b-a,cls=Math.abs(dl)<1e-9?'':dl>0?'deltaUp21':'deltaDown21';return `<div class="compareRow22"><span>${W.LABEL[k]}${W.UNSUPPORTED.has(k)?' *':''}</span><b>${W.pct(a)}</b><b class="${cls}">${W.pct(b)}</b><small class="${cls}">${cls?(dl>0?'+':'')+W.pct(dl):'—'}</small></div>`;};
 const capNote=it&&after.raw[d.effect]>val(after,d.effect)+1e-9?`<div class="short27">상한 도달 · 초과 ${W.pct(after.raw[d.effect]-val(after,d.effect))}는 적용 안 됨</div>`:'';
 const info=it?`<div class="wearInfo27"><span class="gt27-${it.grade}">${W.GRADES[it.grade]}</span>${it.owner?`<em class="own27">${aName(it.owner)} 전용</em>`:'<em class="pub27">공용</em>'}${worn&&worn!==actor?`<em class="pub27">${aName(worn)} 착용 중</em>`:''}</div><div class="muted21">주능력치 ${W.LABEL[W.MAIN[slot]]} +${W.pct(W.mainPct(it))} · ${W.LABEL[d.effect]} +${W.pct(W.effectPct(it))}${W.UNSUPPORTED.has(d.effect)?' (현재 전투 미적용)':''}</div>${capNote}`:'';
 const up=upgradeState30(it,false);
 el.innerHTML=`<div class="equip22 wear27"><div class="pane21 compare22"><div class="heading21"><h3>${sn} 비교</h3><span class="muted21">${an}</span></div><div class="compareArt22"><div class="${cur?gradeCls27(cur):''}">${cur?wearImg27(cur,0,false):'<span class="empty27">—</span>'}<small>현재 착용</small><b>${cur?wearName27(cur):'없음'}</b></div><span>→</span><div class="candidate22 ${it?gradeCls27(it):''}">${it?wearImg27(it):'<span class="empty27">—</span>'}<small>${!it?'선택 없음':same?'착용 중':can?'선택 장비':'착용 제한'}</small><b>${it?wearName27(it):'—'}</b></div></div>${info}<div class="compareRow22 compareHead22"><span>장비 합계</span><b>현재</b><b>선택</b><small>변화</small></div>${keys.map(row).join('')}${up.html}<div class="actions21 gearActions26">${btn(same?'착용 중':'착용','wearOn27','gold21')}${btn('해제','wearOff27')}${btn('강화','wearUp27')}${btn('분해','wearDis27','danger27')}${btn('QA 지급','wearGrant27','qaOnly30')}</div><div class="muted21">상한 적용 후 합계</div></div><div class="pane21 inventory22">${inventoryHead30(sn,list.length)}${slotTabs27()}<div class="bulk26"><label>등급 <select id="grade26"><option value="all">전체</option>${W.GRADES.map((n,i)=>`<option value="${i}" ${gradeFilter26===String(i)?'selected':''}>${n}</option>`).join('')}</select></label></div><div class="itemGrid21">${list.map(i=>{let wr=W.wearer(i.id);return `<button class="item21 wearItem27 ${gradeCls27(i)} ${i.isNew?'new27':''} ${i.id===wearId27?'active21':''} ${cur?.id===i.id?'worn22':''}" data-act21="wear27:${i.id}"><img src="${W.def(i).icon}" alt=""><b>${wearName27(i)}</b><small>${W.GRADES[i.grade]} · ${i.owner?aName(i.owner)+' 전용':'공용'}${wr?' · '+aName(wr)+' 착용':''}</small></button>`;}).join('')||'<p class="muted21">해당 장비 없음</p>'}</div></div></div>`;
 $('grade26').onchange=e=>{gradeFilter26=e.target.value;render();};const q=s=>el.querySelector(`[data-act21="${s}"]`);q('wearOn27').disabled=!can||same;q('wearOff27').disabled=!cur;q('wearUp27').disabled=up.blocked;}
function upgradeDialog27(i,weapon=false,result='',failed=false){
 const box=$('dialog26'),lv=i.lv, W=window.Wear27;
 const name=weapon?wName(i.type,i.grade):W.def(i).name;
 const c=weapon?(lv<10?{gold:costGold26[lv],stones:costShard26[lv]}:null):W.upgradeCost(i);
 const action=(weapon?'doUpgrade26:':'doWearUp27:')+i.id;
 const poor=c&&upgradeState30(i,weapon).blocked;
 const line=`<div class="upResult31 ${failed?'short27':''}" role="status">${result||'한 번 누를 때마다 1회 강화합니다.'}</div>`;
 let body;
 if(!c){
   body=`${line}<p><b>${name} +${lv}</b> · 최대 단계</p>${weapon?'':wearImg27(i)}`;
 }else{
   const art=weapon?`<p><b>${name} +${lv} → +${lv+1}</b></p>`:
    `<div class="upArt27"><figure>${wearImg27(i)}<figcaption>+${lv}</figcaption></figure><span>→</span><figure>${wearImg27(i,lv+1)}<figcaption>+${lv+1}</figcaption></figure></div>${stat(W.LABEL[W.MAIN[W.def(i).slot]],'+'+W.pct(W.mainPct(i))+' → +'+W.pct(W.mainPct(i,lv+1)))}`;
   body=`${line}${art}${costRow30('골드',save26.gold,c.gold)}${costRow30('제련 조각',save26.shards,c.stones)}
    ${stat('성공 확률',rate26[lv]+'%')}
    <p class="muted21">+7 이상 시도 시 실패하면 1단계 하락합니다.${weapon?'':' 주능력치만 오릅니다.'}</p>
    ${poor?'<div class="short27">재화가 부족합니다.</div>':''}`;
 }
 // Keep the footer and focus in place when the next attempt is available.
 if(!result||box.hidden||box.dataset.upAction!==action){
   box.innerHTML=`<article class="upgrade31" role="dialog" aria-modal="true" aria-label="장비 강화"><header><h3>장비 강화</h3></header><div class="dialogBody26"></div><footer>${btn('닫기','dialogClose')}${btn('강화',action,'gold21')}</footer></article>`;
   box.dataset.upAction=action;
 }
 const panel=box.querySelector('.dialogBody26'),button=box.querySelector('footer .gold21');
 panel.innerHTML=`<div class="up27 gradePanel36 ${gradeCls27(i)}">${body}</div>`;
 panel.scrollTop=0;
 button.disabled=!c||!!poor;
 button.hidden=!c;
 box.hidden=false;
}
function attemptUpgrade31(k,weapon){
 const box=$('dialog26'),find=()=>weapon?getItem26(k):Wear27.inst(k);
 if(box.hidden||box.dataset.upAction!==(weapon?'doUpgrade26:':'doWearUp27:')+k)return;
 const i=find();if(!i)return;
 if(upgradeState30(i,weapon).blocked){upgradeDialog27(i,weapon);return}
 const before=i.lv;
 const tx=tx26(()=>{
   if(!weapon){
     const r=Wear27.upgrade(k);if(!r.ok)throw Error(r.msg);
   }else{
     save26.gold-=costGold26[before];save26.shards-=costShard26[before];
     i.lv=rollUpgrade26(before);
   }
 });
 const current=find();
 if(tx.ok)hasBattle=false;
 render();
 const after=current.lv;
 const msg=!tx.ok?'저장 실패 · 재화 차감 없음':after>before?`강화 성공 · +${before} → +${after}`:after<before?`강화 실패 · +${before} → +${after} 하락`:`강화 실패 · +${after} 유지`;
 upgradeDialog27(current,weapon,msg,!tx.ok||after<=before);
}
function craftStats31(rows){return `<div class="craftStats31"><strong>획득 능력치 · +0 확정</strong>${rows}</div>`;}
function craftWeaponStats31(w,g){const it={type:w,grade:g,lv:0},M=weaponM30(it),q=itemProfile26(w,selectedActor,it),pct=n=>Wear27.pct((n-1)*100),rate=window.GearMul30?.CFG;
return craftStats31(stat('기본 공격 피해','+'+pct(M))+stat('고유 스킬 피해','+'+pct(1+(M-1)*(rate?.skill??1)))+(selectedActor==='hyeongon'?stat('소환수 피해','+'+pct(1+(M-1)*(rate?.summon??.8))):'')+stat('보조 공격 피해','+'+pct(1+(M-1)*(rate?.support??.5)))+stat('기본 공격 DPS',q.dps.toFixed(1))+stat('사거리',q.range+' px')+stat('최대 대상',q.maxTargets+'명')+stat('공격 주기',q.dur.toFixed(2)+'초')+Object.entries(WeaponRenew36.stat(it,selectedActor)).map(([k,v])=>stat(Wear27.LABEL[k]||k,'+'+v+'%')).join(''));}
let craftWp27=null;
function craftWpDialog27(){const W=Wear27,F=window.weaponFamilies36||{},families=Object.keys(F).filter(k=>F[k].some(w=>weapons.includes(w)&&w!=='fist'&&canEquip(selectedActor,w)));if(!families.length){warn('제작 가능한 무기가 없습니다.');return;}if(!families.includes(craftWp27))craftWp27=families.find(k=>F[k].some(w=>canEquip(selectedActor,w)))||families[0];if(!W.craftCost(craftGrade27))craftGrade27=0;const g=craftGrade27,c=W.craftCost(g),short=W.craftShort(g),m=W.mats(),pool=F[craftWp27].filter(w=>weapons.includes(w)&&w!=='fist'&&canEquip(selectedActor,w)),cost=(n,h,need)=>`<p class="${h<need?'short27':''}">${n} <b>${h}</b> / ${need}</p>`;
dialog26('공방 제작 · 무기 계열',`<div class="craft27"><div class="craftGrid27">${families.map(k=>{const t=F[k].find(w=>weapons.includes(w)&&w!=='fist'&&canEquip(selectedActor,w));return `<button class="item21 wearItem27 g27-${g} ${k===craftWp27?'active21':''}" data-act21="craftWp27:${k}"><img src="${wp(t)}" alt=""><b>${wName(t,0).replace(/^낡은 /,'')} 계열</b><small>${F[k].filter(w=>weapons.includes(w)&&w!=='fist'&&canEquip(selectedActor,w)).length}종</small></button>`}).join('')}</div><div class="craftSide27"><div class="grant27">${W.CFG.recipes.map((_,k)=>btn(W.GRADES[k],'craftGrade27:'+k,k===g?'active21':'')).join('')}</div><p><b class="gt27-${g}">${W.GRADES[g]} · 무작위 1개 +0</b></p><p class="muted21">획득 확률: 각 ${(100/pool.length).toFixed(2)}% (균등)</p>${pool.map(w=>`<div class="stat21"><span>${wName(w,g)} · ${WeaponRenew36.describe({type:w,grade:g,lv:0},selectedActor)}</span><b>${canEquip(selectedActor,w)?'착용 가능':'착용 제한'}</b></div>`).join('')}${c.parts?cost(W.GRADES[g]+' 장비 조각',save26.gearParts32?.[g]||0,c.parts):cost('골드',save26.gold,c.gold)}${W.MATS.filter(k=>c[k]).map(k=>cost(k+' 재료',m[k],c[k])).join('')}<p class="muted21">등급 확정 · ${aName(selectedActor)} 착용 가능 무기만 · 보관함으로</p>${short.length?`<p class="short27">${short.join('·')} 부족</p>`:''}</div></div>`,'doCraftWp27',short.length>0);}
function craftDialog27(){if(slot26==='weapon')return craftWpDialog27();const W=Wear27,slot=slot26,items=W.ITEMS.filter(i=>i.slot===slot);if(!items.some(i=>i.id===craftItem27))craftItem27=(W.inst(wearId27)&&W.def(W.inst(wearId27)).slot===slot?W.inst(wearId27).item:items[0].id);if(!W.craftCost(craftGrade27))craftGrade27=0;
 const g=craftGrade27,exOk=g>=W.CFG.exclusiveFrom&&g<4;if(!exOk)craftEx27=false;const owner=craftEx27?selectedActor:null;
 const d=W.BY_ID[craftItem27],c=W.craftCost(g,owner),short=W.craftShort(g,owner),m=W.mats(),fake={item:d.id,grade:g,lv:0,owner};
 const exRow=exOk?`<div class="grant27 craftKind27">${btn('공용','craftEx27:0',craftEx27?'':'active21')}${btn(aName(selectedActor)+' 전용 ×'+W.CFG.craftExclusiveCostMul,'craftEx27:1',craftEx27?'active21':'')}</div>`:'';
 const cost=(n,have,need)=>`<div class="stat21 ${have>=need?'':'short27'}"><span>${n}</span><b>${have.toLocaleString()} / ${need.toLocaleString()}</b></div>`;
 dialog26('공방 제작 · '+W.SLOT_NAMES[slot],`<div class="craft27"><div class="craftGrid27">${items.map(i=>`<button class="item21 wearItem27 g27-${g} ${i.id===craftItem27?'active21':''}" data-act21="craftItem27:${i.id}" title="${i.name}"><img src="${i.icon}" alt="${i.name}"><b>${i.name}</b></button>`).join('')}</div><div class="craftSide27"><div class="grant27">${W.CFG.recipes.map((_,k)=>btn(W.GRADES[k],'craftGrade27:'+k,k===g?'active21':'')).join('')}</div>${exRow}<p><b class="gt27-${g}">${W.GRADES[g]} ${d.name} +0</b>${owner?` <em class="own27">${aName(owner)} 전용</em>`:''}</p>${craftStats31(stat(W.LABEL[W.MAIN[slot]],'+'+W.pct(W.mainPct(fake)))+stat(W.LABEL[d.effect],'+'+W.pct(W.effectPct(fake))+(W.UNSUPPORTED.has(d.effect)?' (전투 미적용)':'')))}<div class="stat21 muted21"><span>비용</span><b>보유 / 필요</b></div>${c.parts?cost(W.GRADES[g]+' 장비 조각',save26.gearParts32?.[g]||0,c.parts):cost('골드',save26.gold,c.gold)}${W.MATS.filter(k=>c[k]).map(k=>cost(k+' 재료',m[k],c[k])).join('')}<p class="muted21">성공률 100% · 보관함으로 · ${owner?'전용: 주능력치·효과 ×'+W.CFG.exclusiveMul+', 비용 ×'+W.CFG.craftExclusiveCostMul+', '+aName(owner)+'만 착용':exOk?'공용: 누구나 착용':'공용 장비'}</p>${short.length?`<p class="short27">${short.join('·')} 부족</p>`:''}</div></div>`,'doCraft27',short.length>0);}
function wearClick27(cmd,k){const W=/^(craft|doCraft)/.test(cmd)&&window.Wear27?Wear27:WR();if(!W)return false;/* 제작은 보관함이 비어 있어도 열려야 함 */
 if(cmd==='craft27'){craftDialog27();return true;}
 if(cmd==='craftWp27'){craftWp27=k;craftWpDialog27();return true;}
 if(cmd==='doCraftWp27'){const pool=(window.weaponFamilies36?.[craftWp27]||[]).filter(w=>weapons.includes(w)&&w!=='fist'&&canEquip(selectedActor,w));if(!pool.length){warn('제작 계열을 선택해 주세요.');return true;}let r=W.craftWeapon(pool[Math.floor(Math.random()*pool.length)],craftGrade27);$('dialog26').hidden=true;if(!r.ok){warn(r.msg);render();return true;}const i=r.item;render();dialog26('제작 완료',`<div class="up27 gradePanel36 ${gradeCls27(i)}"><img src="${wp(i.type)}" alt="" style="width:96px;filter:${WeaponRenew36.filter(i.grade)}"><p><b>${W.GRADES[i.grade]} · ${wName(i.type,i.grade)}</b></p><p>무기 보관함에 넣었습니다</p></div>`);return true;}
 if(cmd==='craftItem27'){craftItem27=k;craftDialog27();return true;}
 if(cmd==='craftGrade27'){craftGrade27=+k;craftDialog27();return true;}
 if(cmd==='craftEx27'){craftEx27=k==='1';craftDialog27();return true;}
 if(cmd==='doCraft27'){let r=W.craft(craftItem27,craftGrade27,craftEx27&&craftGrade27>=W.CFG.exclusiveFrom?selectedActor:null);$('dialog26').hidden=true;if(!r.ok){warn(r.msg);render();return true;}let i=r.item;wearId27=i.id;if(!W.canWear(selectedActor,i))showAll=true;render();dialog26('제작 완료',`<div class="up27 gradePanel36 ${gradeCls27(i)}">${wearImg27(i)}<p><b>${W.GRADES[i.grade]} · ${W.def(i).name}</b></p><p>${i.owner?aName(i.owner)+' 전용 (주능력치·효과 ×'+W.CFG.exclusiveMul+')':'공용'}</p></div>`);return true;}
 if(cmd==='slot26'){if(!['weapon','armor','shoes','accessory'].includes(k))return true;slot26=k;wearId27=null;if(screen!=='equipment')go('equipment');else render();return true;}
 if(cmd==='wear27'){wearId27=k;let n=W.inst(k);if(n?.isNew){delete n.isNew;persist26();}let pos=root.querySelector('.inventory22')?.scrollTop||0;render();let inv=root.querySelector('.inventory22');if(inv)inv.scrollTop=pos;return true;}
 if(cmd==='wearOn27'){let r=W.equip(selectedActor,wearId27);if(r.ok){cancelLaunch();hasBattle=false;}render();warn(r.ok?'착용 완료':r.msg);return true;}
 if(cmd==='wearOff27'){W.unequip(selectedActor,slot26);cancelLaunch();hasBattle=false;render();warn('해제 완료');return true;}
 if(cmd==='wearUp27'){let i=W.inst(wearId27);if(!upgradeState30(i,false).blocked)upgradeDialog27(i);return true;}
 if(cmd==='wearDis27'){let i=W.inst(wearId27);if(!i){warn('분해할 장비를 고르세요.');return true;}let who=W.wearer(i.id);if(who){warn(`${aName(who)}이(가) 착용 중이라 분해할 수 없습니다. 먼저 해제하세요.`);return true;}
  let g=W.dismantleGain(i),rare=i.grade>=4;dialog26('장비 분해',`<div class="up27 dis27">${wearImg27(i)}<p><b class="gt27-${i.grade}">${wearName27(i)}</b>${i.owner?` <em class="own27">${aName(i.owner)} 전용</em>`:''}</p><p>얻는 것: ${W.gainText(g)}</p>${rare?`<p class="short27">${W.GRADES[i.grade]} 장비입니다. 레이드 보상으로만 얻을 수 있어요.</p>`:''}<p class="muted21">분해한 장비는 되돌릴 수 없습니다.${i.lv?' 강화에 쓴 제련 조각의 '+Math.round(W.CFG.dismantleStoneRefund*100)+'%를 돌려받습니다.':''}</p></div>`,'doWearDis27:'+i.id);return true;}
 if(cmd==='doWearDis27'){$('dialog26').hidden=true;let r=W.dismantle(k);if(r.ok){wearId27=null;hasBattle=false;}render();warn(r.ok?'분해 완료 · '+W.gainText(r.gain):r.msg);return true;}
 if(cmd==='doWearUp27'){attemptUpgrade31(k,false);return true;}
 if(cmd==='wearGrant27'){if(!window.QAMode?.on)return true;dialog26('QA 지급',`<p>${W.SLOT_NAMES[slot26]} 중 무작위 1개를 고른 등급으로 받습니다. 희귀 이상은 ${Math.round(W.CFG.exclusiveChance*100)}% 확률로 13명 중 1명의 전용이 됩니다.</p><div class="grant27">${W.GRADES.map((n,g)=>btn(n,'doWearGrant27:'+g)).join('')}</div><p class="muted21">레이드 순위 보상 시험 (서버 없음)</p><div class="grant27">${btn('1위','doBox27:rank1')}${btn('2위','doBox27:rank2')}${btn('3위','doBox27:rank3')}${btn('4~100위','doBox27:basic')}</div><p class="muted21">QA 테스트용</p>`);return true;}
 if(cmd==='doBox27'){if(!window.QAMode?.on)return true;let r=W.openBox(k);$('dialog26').hidden=true;if(!r)return true;if(r.item){wearId27=r.item.id;if(!W.canWear(selectedActor,r.item))showAll=true;}render();dialog26(r.name+' 개봉',`<div class="up27 ${r.item?'gradePanel36 '+gradeCls27(r.item):''}">${r.item?wearImg27(r.item):''}<p>${W.boxText(r).replace(r.name+': ','')}</p>${r.item?'':`<p class="muted21">장비 없음 (${Math.round(W.CFG.raidBoxes[k].equip*100)}% 확률)</p>`}</div>`);return true;}
 if(cmd==='doWearGrant27'){if(!window.QAMode?.on)return true;let i=W.grantRandom(slot26,+k);$('dialog26').hidden=true;if(!i)return true;wearId27=i.id;if(!W.canWear(selectedActor,i))showAll=true;render();dialog26('획득',`<div class="up27 gradePanel36 ${gradeCls27(i)}">${wearImg27(i)}<p><b>${W.GRADES[i.grade]} · ${W.def(i).name}</b></p><p>${i.owner?aName(i.owner)+' 전용 (주능력치·효과 ×'+W.CFG.exclusiveMul+')':'공용'}</p></div>`);return true;}
 return false;}

// ── v28 화면: 캐릭터 · 이벤트 (참고 시안 01_UI/reference/character.png · event.png) ──
let charTab28='skill',evTab28='daily';
const roleName28={melee:'근접',ranged:'원거리',magic:'마법'};
// 캐릭터 화면 전신 카툰 그림 (ChatGPT, tools/portrait-art). 못 불러오면 기존 도트 그림으로.
const portrait28=(k,cls='portrait28')=>`<img class="${cls}" src="assets/portraits/${k}.webp" alt="" onerror="this.onerror=null;this.src='${pic('actor',k)}';this.classList.add('pixel28')">`;
function growthPanel35(id){
 const g=window.Classic35?.progress(id);if(!g)return '';
 const cap=Classic35.cfg.cap,max=g.next===0,pct=max?100:Math.min(100,Math.max(0,g.xp/g.next*100)),bonus=((g.level-1)*Classic35.cfg.perLevel*100).toFixed(1),step=(Classic35.cfg.perLevel*100).toFixed(1);
 return `<section class="growth35" aria-label="캐릭터 성장"><div class="growthHead35"><b>Lv.${g.level} / ${cap}</b><span>${max?'MAX':`EXP ${g.xp} / ${g.next} (${Math.floor(pct)}%)`}</span></div><div class="growthTrack35" role="progressbar" aria-label="캐릭터 경험치" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.floor(pct)}"><i style="width:${pct}%"></i></div><div class="growthNote35"><span>공격력 · 최대 체력 +${bonus}%</span><span>${max?'최대 레벨 달성':`다음 레벨 +${step}%p`}</span></div></section>`;
}
function renderChar28(el,id,w,an,q,preview){
 const sk=resolveSkills(id,w),g=WR()?.statsFor(id);
 const rows=sk.map((s,i)=>{let m=skillPresentation(id,w,i,s);return `<div class="skill28"><i><img src="${m?.icon||''}" alt=""></i><div><b><kbd>${'QER'[i]}</kbd>${m?.display_name||s.name}</b><small>${m?.description||''}</small></div><em>${s.cd}초</em></div>`;}).join('')
  +`<div class="skill28 passive28"><i>P</i><div><b>${passive[id]||'미확정'}</b><small>패시브 · 기획 정보</small></div></div>`;
 const growth=window.Classic35?.progress(id),boost=growth?.mul||1;
 const stats=`<div class="statsGrid22">${window.Classic35?stat('레벨 공격력 증가','+'+((growth.level-1)*Classic35.cfg.perLevel*100).toFixed(1)+'%')+stat('레벨 최대 체력 증가','+'+((growth.level-1)*Classic35.cfg.perLevel*100).toFixed(1)+'%')+Classic35.gear(id).map(v=>stat(v.slot,Classic35.label(v))).join(''):''}${stat('최대 체력',Math.round(2900*boost*(1+(g?.hp||0)/100)).toLocaleString())+stat('이동속도',Math.round(205*(1+(g?.move||0)/100))+' px/s')}${stat('공격 DPS',(q.dps*boost).toFixed(1))}${stat('사거리',q.range+' px')}${stat('최대 대상',q.maxTargets+'명')}${stat('공격 주기',q.dur.toFixed(2)+'초')}${g?stat('치명타',`${W_pct28(g.crit)} · 피해 ${g.critDamage}%`):''}</div>${gearSummary27(id)}`;
 el.innerHTML=`<div class="char28"><div class="stage28">${preview.replace(/<img id="preview21"[^>]*>/,portrait28(id))}<span class="stageName28">${an}</span>${growthPanel35(id)}</div><div class="card28 charCard28"><div class="cardHead28"><span class="chip28">${roleName28[kind(w)]||'근접'}</span><small>${wName(w,itemFor26(id)?.grade)}${itemFor26(id)?' +'+itemFor26(id).lv:''}</small></div><div class="seg28">${btn('스킬','charTab28:skill',charTab28==='skill'?'active21':'')}${btn('능력치','charTab28:stat',charTab28==='stat'?'active21':'')}</div><div class="cardBody28">${charTab28==='skill'?rows:stats}</div>${screen==='prepare'&&mode==='raid'?`<div class="manageRow28 ${id==='hyeongon'?'manageCompact31':''}">${btn('장비 관리','screen:equipment','manage28 plain28')}${id==='hyeongon'?btn('소환수 관리','pet30:team','manage28 plain28'):''}${raidStartBtn30()}</div>`:id==='hyeongon'?`<div class="manageRow28 manageCompact31">${btn('장비 관리','screen:equipment','gold21 manage28')}${btn('소환수 관리','pet30:team','manage28 plain28')}</div>`:btn('장비 관리','screen:equipment','gold21 manage28')}</div></div>`;
 el.querySelectorAll('.raidGo28').forEach(b=>b.disabled=busy);
}
const W_pct28=v=>(Math.round(v*10)/10)+'%';
const evIcon28={login:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M7 14h3M14 14h3M7 18h3"/>',kill:'<path d="M6 13V8a2 2 0 0 1 4 0v3-5a2 2 0 0 1 4 0v5-3a2 2 0 0 1 4 0v6a7 7 0 0 1-7 7h-1a6 6 0 0 1-6-6z"/>',waveRun:'<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',wave:'<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',raid:'<path d="M12 3a8 8 0 0 0-5 14v3h10v-3a8 8 0 0 0-5-14z"/><circle cx="9" cy="11" r="1.6"/><circle cx="15" cy="11" r="1.6"/><path d="M10 20v-3M14 20v-3"/>',skill:'<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',gift:'<rect x="3" y="9" width="18" height="12" rx="1"/><path d="M2 5h20v4H2zM12 5v16M12 5C4 5 5 0 9 2l3 3c8 0 7-5 3-3z"/>'};
// 캐릭터 대표 색 (만화책 스타일 강조색, comic29.css 의 --hero29). 그림 속 옷 색에서 고름 — 바꾸고 싶으면 여기만 수정.
const HERO29={donggi:'#f0731f',hyeongon:'#2f6fe0',jeongyong:'#ff6fa3',giseop:'#13a89e',eunsuk:'#e8a317',fallen:'#7d3ee0',jiyoung:'#c81e4a',yungon:'#4a9b3c',sanghun:'#e8382f',gyeongchan:'#5b5bd6',daegeon:'#f2c200',gyeongsu:'#3a86c8',jaehan:'#ff4d3d'};
// 이벤트 그림 = 장비 여러 개 (사용자 결정 2026-12-13: 캐릭터 대신 '장비를 얻는 이벤트'임이 보이게)
const evWeapons28=['sword','rifle','lionhammer','scythe','starlight','shurikenFire'];
const ico28=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${evIcon28[k]||evIcon28.gift}</svg>`;
const bar28=(n,goal)=>`<div class="bar28"><i style="width:${Math.min(100,Math.round(n/goal*100))}%"></i></div>`;
function renderEvents28(el){
 const M=Mission28,st=M.state(),cnt=t=>t==='daily'?M.DAILY.filter(d=>!st.daily[d.id].claimed&&st.daily[d.id].n>=d.goal).length:M.EVENTS.filter(e=>{let r=st.events[e.id];return !r.claimed&&e.goals.every(x=>r.prog[x.id]>=x.goal);}).length;
 const tab=(k,n)=>`<button class="btn21 ${evTab28===k?'active21':''}" data-act21="evTab28:${k}">${n}${cnt(k)?`<i class="dot28">${cnt(k)}</i>`:''}</button>`;
 let body='';
 if(evTab28==='daily'){body=`<div class="card28 daily28"><div class="cardHead28"><h2>일일 미션</h2><small>매일 00:00 (한국 시간) 초기화</small></div>${M.DAILY.map(d=>{let r=st.daily[d.id],done=r.n>=d.goal;return `<div class="goal28 ${r.claimed?'claimed28':''}"><span class="gi28">${ico28(d.id)}</span><div><b>${d.name}</b>${bar28(r.n,d.goal)}</div><em>${Math.min(r.n,d.goal)}/${d.goal}</em><span class="rw28">${M.REWARD_NAME[d.kind]} ${d.n}</span>${r.claimed?'<span class="ok28">✓</span>':btn(done?'받기':'진행 중','m28d:'+d.id,done?'gold21':'')}</div>`;}).join('')}${(()=>{const a=window.Renew30?.dailyAllState();if(!a)return '';return `<div class="goal28 all30 ${a.claimed?'claimed28':''}"><span class="gi28">${ico28('gift')}</span><div><b>일일 미션 모두 완료</b>${bar28(a.count,5)}</div><em>${a.count}/5</em><span class="rw28">보물상자 1</span>${a.claimed?'<span class="ok28">✓</span>':a.done?btn('모두 받기','m30all','gold21'):'<span class="btn21 done28">5개 완료 시</span>'}</div>${window.QAMode?.on&&!a.done?`<div class="qaRow30">${btn('5개 완료 테스트','m30qa','qaOnly30')}</div>`:''}`;})()}</div>`;}
 else{const e=M.EVENTS[0],r=st.events[e.id],done=e.goals.every(x=>r.prog[x.id]>=x.goal);
  body=`<div class="event28"><div class="evArt28 gearArt28">${evWeapons28.map((k,i)=>`<img class="w28 w28-${i}" src="${wp(k)}" alt="">`).join('')}<span class="gift28">${ico28('gift')}</span><b class="evTag28">레이드 무기</b></div><div class="card28"><div class="cardHead28"><h2 class="evTitle28">${e.name}</h2></div>${e.goals.map(x=>`<div class="goal28"><span class="gi28">${ico28(x.id)}</span><div><b>${x.name}</b>${bar28(r.prog[x.id],x.goal)}</div><em>${Math.min(r.prog[x.id],x.goal)}/${x.goal}</em>${r.prog[x.id]>=x.goal?'<span class="ok28">✓</span>':''}</div>`).join('')}<div class="reward28"><span class="gi28 big28">${ico28('gift')}</span><b>${e.reward}</b>${r.claimed?'<span class="btn21 done28">수령 완료</span>':btn(done?'받기':'진행 중','m28e:'+e.id,done?'gold21':'')}</div></div></div>`;}
 el.innerHTML=`<div class="events28"><div class="seg28 evTabs28">${tab('daily','일일 미션')}${tab('event','이벤트')}</div>${body}</div>`;
 for(const b of el.querySelectorAll('[data-act21^="m28"]'))if(b.textContent==='진행 중')b.disabled=true;
}
function click28(cmd,k){
 if(cmd==='charTab28'){charTab28=k==='stat'?'stat':'skill';render();return true;}
 if(cmd==='evTab28'){evTab28=k==='event'?'event':'daily';render();return true;}
 if(cmd==='m28d'){let r=Mission28.claimDaily(k);render();warn(r.ok?'미션 보상 · '+r.msg:r.msg);return true;}
 if(cmd==='m30all'){Renew30.claimDailyAll().then(r=>{render();warn(r.msg);});return true;}
 if(cmd==='m30qa'){Renew30.qaCompleteDaily();render();return true;}
 if(cmd==='story30'){if(window.Story30?.act(k))render();return true;}if(cmd==='book30'){book30=k==='pets'?'pets':'cards';render();return true;}
 if(cmd==='bookQA30'){Renew30.bookQA(k);render();return true;}
 if(cmd==='rank30'){Renew30.openRanking(k==='raid'?'raid':'wave');return true;}
 if(cmd==='order30'){Renew30.order(+k).then(()=>{if(screen==='shop')render();});return true;}
 if(cmd==='odds30'){shopOdds30();return true;}
 if(cmd==='regular30'){Renew30.claimRegular().then(ok=>{render();if(ok)warn('윤곤 영입 완료 · 캐릭터 화면에서 선택할 수 있습니다.');});return true;}
 if(cmd==='raidGo30'){let t=Renew30.raidToday(),g=Renew30.raidGate(t);if(g){warn(g);return true;}raidBanner30={day:t.day,boss:t.boss};go('prepare','raid');return true;}
 if(cmd==='m28e'){let r=Mission28.claimEvent(k);render();if(r.ok)dialog26('이벤트 보상',`<div class="up27 gradePanel36 ${gradeCls27(r.item)}"><img src="${wp(r.item.type)}" alt=""><p><b class="gt27-5">레이드 · ${wName(r.item.type,r.item.grade)} +0</b></p><p class="muted21">무기 보관함에 넣었습니다.</p></div>`);else warn(r.msg);return true;}
 return false;}
function shopOdds30(){const G=Renew30.GRADES,P=window.Pet30,fmtPct=n=>Number(n.toFixed(4))+'%';dialog26('어달밤 보상 확률',Renew30.SHOP.map((m,i)=>{const chance=P?.CFG.shopChance[i]||0;return `<h4>${m.name} · ${m.price.toLocaleString()} ${m.gems?'보석':'G'}</h4>${stat('소환수 추첨',fmtPct(chance*100))}${chance?stat('계열별 추첨 확률 (균등)',fmtPct(chance*100/P.shopPoolSize())):''}${m.weights.map((v,j)=>v?stat(j===0?'골드 '+m.gold.join('~'):j===1?'제련 조각 '+m.stone.join('~'):G[j-2]+' 장비 (무기·비무기)',fmtPct(m.gems?v/10:v/10*(1-chance))):'').join('')}`;}).join('')+`<p class="muted21">소환수 추첨 성공 시 기본 5계열 외 계열 중 하나를 균등 추첨합니다. 이미 보유한 계열이면 진화 조각 ${P?.CFG.dupShards??0}개로 변환됩니다. 소환수 추첨 실패 시 골드·제련 조각·장비 중 하나를 지급합니다. 위 확률은 주문 1회 기준입니다.</p><p class="muted21">기본 보상 장비는 무기 50% · 방어구·신발·장신구 50%. 희귀 이상 비무기는 30% 확률로 캐릭터 전용. </p><h4>오마카세 특별 보상 · 매 주문 1종 추가</h4>${stat('전설 장비 조각 3~5개','60%')}${stat('레이드 장비 조각 2~4개','30%')}${stat('전설 장비 완제품','8%')}${stat('레이드 장비 완제품','2%')}<p class="muted21">특별 완제품은 무기·장신구·신발·방어구 각 25%입니다. 부위 안에서 품목은 균등 추첨합니다. 공방에서 전설 조각 30개 또는 레이드 조각 50개로 해당 등급의 원하는 장비를 제작할 수 있습니다.</p>`);}
function rankBtn30(m){let n=window.Renew30?.unclaimed(m)||0;return `<button type="button" class="btn21 rank30btn" data-act21="rank30:${m}">🏆 랭킹 · 보상${n?`<i class="dot28">${n}</i>`:''}</button>`;}
// 레이드 입장 화면: 보스 스킬·레이드 아이템 아이콘 줄. 누르면 작은 말풍선 설명 (RaidCore.guide)
const esc30=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
function raidGuide30(t){const G=window.RaidCore?.guide(t.boss,t.day);if(!G)return '';const chip=(ic,name,desc,cls='')=>`<button type="button" class="rgChip30 ${cls}" data-tip30="${esc30(name)}|${esc30(desc)}" aria-label="${esc30(name)}: ${esc30(desc)}"><i>${ic}</i><span>${name}</span></button>`;
 return `<div class="rg30"><h4>보스 스킬 <small>${t.boss==='jichan'?'오늘은 밝은 3개만 나옴 · ':''}눌러서 설명</small></h4><div class="rgRow30">${G.skills.map(s=>chip(s.icon,s.name,(s.off?'(오늘은 안 나옴) ':'')+s.desc,(s.off?'off':'')+(s.hot?' hot':''))).join('')}</div><h4>레이드 아이템 <small>보급 상자에서 획득</small></h4><div class="rgRow30">${G.items.map(it=>chip(`<img src="${it.icon}" alt="">`,it.name,it.desc,'item')).join('')}</div><div class="rgTip30" hidden><b></b><span></span></div></div>`;}
let raidTipDispose27=()=>{};
function bindRaidTips30(el){raidTipDispose27();const box=el.querySelector('.rg30');if(!box)return;const tip=box.querySelector('.rgTip30');let cur=null;
 const abort=new AbortController(),signal=abort.signal;
 const hide=()=>{cur?.classList.remove('on30');cur=null;tip.hidden=true;tip.remove();};
 raidTipDispose27=()=>{hide();abort.abort();raidTipDispose27=()=>{};};
 const place=()=>{if(!cur)return;const r=cur.getBoundingClientRect(),w=Math.min(260,window.innerWidth-16);tip.style.width=w+'px';tip.style.maxHeight='none';tip.style.left=Math.max(8,Math.min(window.innerWidth-w-8,r.left+r.width/2-w/2))+'px';tip.style.top='0px';const h=tip.getBoundingClientRect().height,below=window.innerHeight-r.bottom-12,above=r.top-12,up=below<h&&above>below,room=Math.max(32,up?above:below);tip.style.maxHeight=Math.min(window.innerHeight-16,room)+'px';const height=tip.getBoundingClientRect().height;tip.style.top=Math.max(8,Math.min(window.innerHeight-height-8,up?r.top-height-6:r.bottom+6))+'px';};
 tip.style.cssText='position:fixed;z-index:9600;background:#15120f;color:#fffaf0;border:2px solid #ffd23f;padding:7px 10px;font:12px/1.4 "Malgun Gothic",system-ui;box-sizing:border-box;box-shadow:3px 3px 0 #0005;border:1px solid #e2c98d;overflow:auto;overflow-wrap:anywhere;pointer-events:auto';
 tip.firstChild.style.cssText='display:block;color:#ffe2a1;font-size:13px;margin-bottom:3px';
 box.querySelectorAll('.rgChip30').forEach(b=>b.addEventListener('click',e=>{e.stopPropagation();if(cur===b){hide();return;}hide();cur=b;b.classList.add('on30');const [n,...d]=b.dataset.tip30.split('|');tip.firstChild.textContent=n;tip.lastChild.textContent=d.join('|');tip.hidden=false;document.body.append(tip);place();},{signal}));
 document.addEventListener('click',e=>{if(!tip.contains(e.target)&&!cur?.contains(e.target))hide();},{signal});
 window.addEventListener('resize',place,{signal});window.addEventListener('scroll',e=>{if(!tip.contains(e.target))place();},{capture:true,signal});
}
// QA 웨이브 테스트 (2026-12-14): 시작 웨이브 + 보조 무기 카드 레벨을 골라 바로 그 웨이브부터. QA 모드에서만 보임.
const QAWAVE_KEY30='juyeop.qa.waveTest30',QAWAVE_CARDS30=['core_01','core_07','qa_turret'];
function qaWaveLoad30(){let s={wave:15,cards:{core_01:5,core_07:5,qa_turret:5},gear:-1,lv:0};try{const r=JSON.parse(localStorage.getItem(QAWAVE_KEY30)||'null');if(r&&Number.isInteger(r.wave)&&r.cards)s={...s,wave:r.wave,cards:{...s.cards,...r.cards},gear:Number.isInteger(r.gear)?r.gear:-1,lv:Number.isInteger(r.lv)?r.lv:0,weapon:typeof r.weapon==='string'?r.weapon:''};}catch(_){}return s;}
// QA 장비 지급·착용: 무기 = 지금 장착한 무기 종류(맨손이면 무기 없음), 방어구·신발·장신구 = 지금 낀 아이템, 빈 칸은 기본(검은띠 도복·캔버스화·톱니바퀴 목걸이)
const QAGEAR_DEFAULT30={armor:'armor_07',shoes:'shoes_08',accessory:'accessory_01'};
function qaGear30(actor,grade,lv,wtype=''){const W=window.Wear27,out=[];
 const cur=wtype?{type:wtype}:itemFor26(actor);if(wtype==='fist'){delete save26.equip[actor];persist26();out.push('맨손');}else if(cur&&cur.type!=='fist'&&canEquip(actor,cur.type)){let it=save26.bag.find(i=>i.type===cur.type&&i.grade===grade&&i.lv===lv&&(!owner26(i.id)||owner26(i.id)===actor));if(!it){it={id:'q'+(++save26.seq),type:cur.type,grade,lv};save26.bag.push(it);}save26.equip[actor]=it.id;persist26();out.push(names[cur.type]);}
 if(W)for(const sl of W.SLOTS){const now=W.equipped(actor)[sl],item=now?now.item:QAGEAR_DEFAULT30[sl];let it=W.bag().find(i=>i.item===item&&i.grade===grade&&i.lv===lv&&!i.owner&&(!W.wearer(i.id)||W.wearer(i.id)===actor));if(!it){it=W.grant(item,grade,()=>1);if(!it)continue;it.lv=lv;}W.equip(actor,it.id);out.push(W.def(it).name);}
 return out;}
function qaWeapon30(actor,wtype){if(wtype==='fist'){delete save26.equip[actor];persist26();return ['맨손'];}if(!canEquip(actor,wtype))return [];
 let it=save26.bag.find(i=>i.type===wtype&&i.grade===0&&i.lv===0&&(!owner26(i.id)||owner26(i.id)===actor));if(!it){it={id:'q'+(++save26.seq),type:wtype,grade:0,lv:0};save26.bag.push(it);}save26.equip[actor]=it.id;persist26();return [names[wtype]+' 일반 +0'];}
function qaWaveDialog30(){if(!window.QAMode?.on)return;const s=qaWaveLoad30(),last=window.lastWave17?lastWave17():40,opt=(n,v)=>`<option value="${n}"${n===v?' selected':''}>${n}</option>`;
 const waves=Array.from({length:last},(_,i)=>opt(i+1,s.wave)).join(''),lv=v=>[0,1,2,3,4,5].map(n=>opt(n,v)).join('');
 const rows=QAWAVE_CARDS30.map(id=>`<label class="stat21"><span>${(window.qa16&&card16?.get?.(id)?.name)||id}</span><select data-qawave30="${id}">${lv(s.cards[id]??0)}</select></label>`).join('');
 const gears=`<option value="-1"${s.gear<0?' selected':''}>지금 장비 그대로</option>`+grades26.map((g,i)=>`<option value="${i}"${i===s.gear?' selected':''}>${g}</option>`).join(''),lvs=Array.from({length:11},(_,i)=>opt(i,s.lv)).join('');
 const wopts=`<option value="">지금 무기 그대로</option>`+weapons.filter(w=>canEquip(selectedActor,w)).map(w=>`<option value="${w}"${w===s.weapon?' selected':''}>${w==='fist'?'맨손':names[w]}</option>`).join('');
 dialog26('웨이브 테스트 (QA)',`<label class="stat21"><span>시작 웨이브</span><select data-qawave30="wave">${waves}</select></label>${rows}<label class="stat21"><span>무기 종류</span><select data-qawave30="weapon">${wopts}</select></label><label class="stat21"><span>장비 등급</span><select data-qawave30="gear">${gears}</select></label><label class="stat21"><span>장비 강화</span><select data-qawave30="lv">${lvs}</select></label><p class="muted21">장비 등급을 고르면 지금 무기 종류(맨손이면 무기 없음)와 방어구·신발·장신구(빈 칸은 검은띠 도복·캔버스화·톱니바퀴 목걸이)를 그 등급·강화로 지급해 착용합니다. 현재 캐릭터로 시작합니다. 다른 카드는 없이 시작하고, 이후 웨이브 카드는 평소대로 고릅니다. 기록은 웨이브 타이머를 누르면 볼 수 있습니다.</p>`,'qaWaveGo30');}
async function qaWaveGo30(){if(!window.QAMode?.on)return;const d=$('dialog26'),val=k=>+d.querySelector(`[data-qawave30="${k}"]`)?.value,s={wave:val('wave')||15,cards:{}};for(const id of QAWAVE_CARDS30)s.cards[id]=val(id)||0;s.gear=Number.isFinite(val('gear'))?val('gear'):-1;s.lv=val('lv')||0;s.weapon=d.querySelector('[data-qawave30="weapon"]')?.value||'';
 try{localStorage.setItem(QAWAVE_KEY30,JSON.stringify(s));}catch(_){}d.hidden=true;
 // 장비 등급 '그대로' + 무기만 고르면 그 무기를 일반 +0 으로 (방어구·신발·장신구는 손대지 않음)
 if(s.gear>=0||s.weapon){try{const got=s.gear>=0?qaGear30(selectedActor,s.gear,s.lv,s.weapon):qaWeapon30(selectedActor,s.weapon);warn(`QA 장비 착용: ${s.gear>=0?grades26[s.gear]+' +'+s.lv+' · ':''}${got.join(', ')}`);}catch(e){console.error(e);warn('QA 장비 지급 실패: '+e.message);return;}}
 if(!await close('wave'))return;
 // setTestWave 가 reset() 으로 카드를 지우므로 카드는 그 뒤에 준다
 if(!qa14.setTestWave(s.wave)){warn('웨이브 설정 실패');return;}
 qa16.clear();for(const [id,l] of Object.entries(s.cards))if(l>0)qa16.give(id,l);playerHP=maxHP14();}
// Daily sweeps use the local inventory transaction. Never run combat/ranking hooks.
function sweepState39(){
 const day=Renew30.kstDay(),s=save26.sweep39;
 let best=Number.isSafeInteger(save26.bestClear39)?save26.bestClear39:0;
 for(const row of Object.values(save26.rank30?.wave||{}))
   if(Number.isSafeInteger(row?.best))best=Math.max(best,row.best);
 const left=s?.day>day?0:3-(s?.day===day?s.used:0);
 const p=save26.pet30?.daily,used=p?.day===day?p.tiers:[];
 const tiers=Object.keys(Pet30.CFG.bossShards).map(Number).filter(t=>t<=best&&!used.includes(t));
 return {best,day,left,tiers};
}
function sweepButton39(){
 if(!window.Pet30||!window.Renew30)return '';
 return btn('즉시 소탕 '+sweepState39().left+'/3','sweep39');
}
function sweepBase39(n){
 const cap=lastWave17(),stop=Math.min(n,cap);
 let kills=(n-stop)*goal17(cap);
 for(let i=1;i<=stop;i++)kills+=goal17(i);
 const mats={},cfg=Wear27.CFG.clearMats;
 for(const k of Wear27.MATS)mats[k]=(cfg.every[k]||0)*n+(cfg.every5[k]||0)*Math.floor(n/5)+(cfg.every10[k]||0)*Math.floor(n/10);
 return {kills,gold:kills*8,xp:Math.round(n*.8),mats};
}
function sweepGrant39(count,actor,day){
 const {best,left,tiers,day:now}=sweepState39();
 if(!current26()||day!==now||!Number.isSafeInteger(best)||best<=0||!Number.isInteger(count)||count<1||count>left||locked30(actor))throw Error('stale');
 const base=sweepBase39(best),mats={고급:0,희귀:0,영웅:0};
 for(let i=0;i<count;i++){
   const drop={...base.mats};
   // Base kill drops, without run-specific cards.
   for(let j=0;j<base.kills;j++){
     const q=Math.random();
     if(q<.025)drop[q<.002?'영웅':q<.009?'희귀':'고급']++;
   }
   for(const k of Wear27.MATS)mats[k]+=Math.round(drop[k]*.8);
 }
 if(!Wear27.addMats(mats))throw Error('materials');
 const gold=count*base.gold;
 save26.gold+=gold;
 const xp=save26.heroXP35||={},old=xp[actor]||0,cap=Classic35.cfg.cap;
 const gain=Math.max(0,Math.min(base.xp*count,5*cap*(cap-1)/2-old));
 xp[actor]=old+gain;
 const rolls=[];
 if(tiers.length){
   const p=Pet30.st(),cfg=Pet30.CFG;
   if(p.daily?.day!==day)p.daily={day,tiers:[]};
   for(const t of tiers){
     const [lo,hi]=cfg.bossShards[t];
     const n=Math.random()<cfg.dropChance?lo+Math.floor(Math.random()*(hi-lo+1)):0;
     p.daily.tiers.push(t);p.shards+=n;rolls.push('W'+t+' '+(n?'+'+n:'미획득'));
   }
 }
 save26.sweep39={day,used:3-left+count};
 save26.bestClear39=best;
 return {mats,gold,gain,rolls};
}
let sweepDay39;
function sweep39(k){
 if(busy||screen!=='prepare'||mode!=='wave')return;
 const {day,left,best,tiers}=sweepState39(),actor=selectedActor,name=aName(actor);
 const line=t=>'<div style="margin:6px 0;line-height:1.4">'+t+'</div>';
 if(!k){
   sweepDay39=day;
   const base=sweepBase39(best);
   const body=!best?'웨이브를 1단계 이상 클리어하면 소탕할 수 있어요.':!left?'오늘 소탕을 모두 사용했어요.':
     line('<b>W1 ~ W'+best+' · '+name+'</b>')+
     line('1회당 골드 +'+base.gold.toLocaleString()+' · 경험치 +'+base.xp+' (만렙 제외)')+
     line('강화 재료 무작위 · 기본 보상의 80%')+
     line(tiers.length?'진화 조각 추첨 · W'+tiers.join(' / W')+' 각 '+Math.round(Pet30.CFG.dropChance*100)+'%':best<10?'W10부터 소환수 진화 조각 추첨':'오늘 가능한 보스 추첨 완료')+
     line('직접 전투와 합쳐 보스별 하루 1회 추첨');
   dialog26('웨이브 소탕 · '+left+'/3',body+line('매일 0시 초기화 (한국 시간)'));
   $('dialog26').querySelector('footer').style.flexWrap='wrap';
   if(best&&left)$('dialog26').querySelector('footer').insertAdjacentHTML('beforeend',btn('1회 소탕','sweep39:1','gold21')+(left>1?btn(left+'회 일괄','sweep39:'+left,'gold21'):''));
   return;
 }
 if(!sweepDay39)return;
 const date=sweepDay39;sweepDay39=null;
 const r=tx26(()=>sweepGrant39(+k,actor,date));
 if(!r.ok)return dialog26('소탕 실패','횟수와 보상은 변경되지 않았어요. 새로고침 후 다시 시도해 주세요.');
 const {gold,gain,mats,rolls}=r.value;
 render();
 dialog26(k+'회 소탕 완료 · 남은 횟수 '+(left-k)+'/3',
   line('<b>골드 +'+gold.toLocaleString()+'</b> · '+name+' 경험치 +'+gain+' (Lv.'+Classic35.progress(actor).level+')')+
   line(Wear27.MATS.map(t=>t+' +'+mats[t]).join(' · '))+
   (rolls.length?line('소환수 진화 조각<br>'+rolls.join(' · ')):''));
}
function prepareFooter30(){if(mode==='wave')return rankBtn30('wave')+sweepButton39()+(window.QAMode?.on?btn('웨이브 테스트 (QA)','qaWave30','qaOnly30'):'')+btn('웨이브 시작','start:wave','gold21');if(window.QAMode?.on)return `<span class="qaOnly30 qaTag30">QA 보스 선택</span>`+btn('지찬 레이드 (QA)','start:raid_jichan')+btn('지영 레이드 (QA)','start:raid_jiyoung');return '';}   // 일반 레이드 도전은 캐릭터 카드 안 (장비 관리 옆)
function raidStartBtn30(){const t=window.Renew30?.raidToday();if(!t)return '';const boss=raidBanner30?.boss||t.boss,left=Math.max(0,t.max-t.attempts);return btn(window.QAMode?.on?`${Renew30.RAID.names[boss]||t.name} 레이드 도전`:`레이드 도전 · ${left}/${t.max}`,'start:raid_'+boss,'gold21 manage28 raidGo28');}
function gearReceipt29(){
 if(transferQA)return '';
 const base=save26.gearTransfer1,bonus=save26.gearTransfer2;
 if(!base)return '';
 const q=base.quote,x=bonus?.extra;
 if(!q||!x||bonus.stage!=='done')return '<section class="card28"><h3>장비 이전</h3><p>정산 확인 중입니다. 완료되지 않으면 기존 기기에서 다시 접속하세요.</p></section>';
 return `<section class="card28"><h3>이전 장비 환산 내역</h3>
 ${stat('회수 장비',q.count+'개')}${stat('전설 / 레이드',q.held[0]+'개 / '+q.held[1]+'개')}
 ${stat('장비 골드',(q.baseGold+x.gold).toLocaleString())}${stat('강화 골드',q.upgradeGold.toLocaleString())}${stat('제련 조각',q.stones.toLocaleString())}
 ${stat('고급 / 희귀 / 영웅 재료',q.mats[0]+' / '+q.mats[1]+' / '+(q.mats[2]+x.hero))}</section>`;
}
function render(){raidTipDispose27();if(qaFundsAllowed36()&&!save26.qaFunds36)qaFunds36();const footer=$('prepareAction24');footer.innerHTML=screen==='prepare'?prepareFooter30():'';footer.querySelectorAll('button').forEach(b=>{b.disabled=busy;if(mode==='wave')b.style.minWidth='0'});if(busy&&!raidEntryPending&&screen==='prepare')footer.insertAdjacentHTML('beforeend',btn('로딩 취소','cancelStart'));footer.hidden=screen!=='prepare'||!footer.innerHTML;const id=selectedActor,w=selectedWeapon(),q=basicProfile(w,id),an=aName(id);const title=screen==='title';$('titleGate22').hidden=!title;root.classList.toggle('titleMode22',title);if(title){titleGate();return;}
let prev=history23.at(-1);let back=$('back21');back.disabled=false;back.textContent='← '+(prev?label23(prev.screen,prev.mode):screen==='lobby'?'시작 화면':'로비');back.setAttribute('aria-label','뒤로가기: '+back.textContent.slice(2));$('title21').textContent=({lobby:'주엽공고',character:'캐릭터',equipment:'장비',prepare:modeInfo[mode][0]+' 준비',battle:'전투',shop:'어달밤',events:'미션 · 이벤트',notices:'공지사항',settings:'설정',book:'도감',raidIntro:'월드 레이드',story:'스토리'})[screen]||'주엽공고';root.dataset.screen26=screen;root.style.setProperty('--hero29',HERO29[id]||'#e8382f');$('tabs21').innerHTML=screen==='lobby'?ib26('notice','공지사항','screen:notices')+ib26('event','이벤트','screen:events')+'<span class="topSpacer26"></span>'+ib26('settings','설정','screen:settings'):(['character','equipment','prepare','shop'].includes(screen)?wallet26():'')+ib26('home','홈','screen:lobby')+ib26('settings','설정','screen:settings');$('tabs21').hidden=false;{let evb=$('tabs21').querySelector('[data-act21="screen:events"]');if(evb&&window.Mission28){let n=Mission28.claimable();if(n)evb.dataset.badge28=n;}}let faces=['character','equipment','prepare'].includes(screen);$('faceNav22').hidden=!faces;$('faces21').hidden=!faces;$('faces21').style.display=faces?'flex':'none';let scroll=$('faces21').scrollLeft;$('faces21').innerHTML=faces?actorIds.map(k=>`<button data-act21="actor:${k}" class="${id===k?'active21':''} ${locked30(k)?'locked30':''}" ${locked30(k)?`aria-label="${aName(k)} 잠김"`:''}><img src="${pic('face',k)}" alt=""><span class="faceLabel35"><span>${locked30(k)?'🔒 ':''}${aName(k)}</span>${locked30(k)?'':`<small>Lv.${window.Classic35?.progress(k).level||1}</small>`}</span></button>`).join(''):'';$('faces21').scrollLeft=scroll;requestAnimationFrame(syncFaceNav22);let el=$('content21');let preview=`<div class="pane21 preview21"><img id="preview21" class="previewActor25" src="${pic('actor',id)}" alt="${an} 원본 캐릭터 미리보기"><div class="slotRail26 left26"><button class="slot26 ${itemFor26(id)?gradeCls27(itemFor26(id)):''}" data-act21="weaponTip" aria-label="현재 무기 능력치"><img src="${wp(w)}" alt=""><small>무기</small></button>${wearSlot27(id,'armor')}</div><div class="slotRail26 right26">${wearSlot27(id,'shoes')}${wearSlot27(id,'accessory')}</div><h3>${an}</h3><span class="muted21">${wName(w)}${itemFor26(id)?' +'+itemFor26(id).lv:''}</span></div>`;
if(screen==='lobby'){el.innerHTML=`<div class="lobby26"><div class="lobbyLead26"><span>JUYEOP</span><h1>주엽공고</h1><p>오늘의 이야기를 시작하세요.</p></div><div class="zig26"><button class="scene26 story26" data-act21="screen:story"><span>01</span><strong>스토리</strong><small>${window.Story30?`영입 ${Story30.progress().n} / ${Story30.progress().max}`:"사건 일지"}</small></button><button class="scene26 battle26" data-act21="screen:battle"><span>02</span><strong>전투</strong><small>웨이브 · 레이드 · 미니게임 · 스파링 링</small></button><button class="scene26 shop26" data-act21="screen:shop"><span>03</span><strong>어달밤</strong><small>윤곤의 안주 주문</small></button></div><nav class="bottom26">${ib26('character','캐릭터','screen:character')}${ib26('equipment','장비','screen:equipment')}${ib26('book','도감','screen:book')}${ib26('mission','미션','mission30')}</nav></div>`;{let mb=el.querySelector('[data-act21="mission30"]'),n=window.Mission28?.claimable()||0;if(mb&&n)mb.dataset.badge28=n;}return;}
if(screen==='book'){Renew30.renderBook(el,book30);return;}if(screen==='story'){if(window.Story30)Story30.render(el);else el.innerHTML='<p class="muted21">스토리 모듈을 불러오지 못했습니다.</p>';return;}
if(screen==='raidIntro'){window.RankServer30?.syncGems?.();const t=Renew30.raidToday(),g=Renew30.raidGate(t),pct=t.remainingHP/t.maxHP*100;el.innerHTML=`<div class="raidIntro30 boss-${t.boss}"><div class="raidArt30"><img src="assets/portraits/${t.boss}.webp" alt="" onerror="this.onerror=null;this.src='${pic('actor',t.boss)}'"></div><article class="card28 raidCard30"><small class="chip28">오늘의 보스 · ${t.day} (한국 시간)</small><h2>${t.name} 레이드</h2><div class="hp30" role="img" aria-label="남은 체력 ${Math.round(pct)}%"><i style="width:${pct}%"></i></div><p class="hpText30">남은 HP ${t.remainingHP.toLocaleString()} / ${t.maxHP.toLocaleString()}</p><p>남은 도전 <b>${Math.max(0,t.max-t.attempts)} / ${t.max}</b> · 3분 · 참여 보석 +1 · 토벌 시 참여자 +10 (다음 날까지 접속)</p><p class="muted21">내일: ${Renew30.RAID.names[Renew30.raidBossOf(Renew30.kstDay(Date.now()+864e5))]} 레이드 · 23시 57분 이후에는 새 도전을 시작할 수 없습니다.</p>${raidGuide30(t)}<div class="actions21">${rankBtn30('raid')}${btn(g||'레이드 도전','raidGo30','gold21')}</div>${window.QAMode?.on?'<p class="muted21 qaOnly30">QA 모드: 다음 화면에서 보스 직접 선택 · 도전 횟수 차감 없음</p>':''}</article></div>`;if(g)el.querySelector('[data-act21="raidGo30"]').disabled=true;bindRaidTips30(el);return;}
if(screen==='battle'){el.innerHTML=`<div class="battleMenu26">${[['wave','웨이브','40 이후 무한 순환'],['raid','레이드','오늘의 보스 · 매일 교대'],['minigame','미니게임','캠퍼스 러시 · 장애물 질주'],['ring','스파링 링 🥊','기섭·정용 무한 콤보 · 자이언트 스윙']].map(([k,n,d])=>`<button class="mode22 ${k}" data-act21="mode:${k}"><strong>${n}</strong><small>${d}</small></button>`).join('')}</div>`;return;}
if(screen==='shop'){window.RankServer30?.syncGems?.();const R=Renew30,sh=R.shop(),n=Math.min(sh.orders,R.STAMPS),speech=sh.recruited?'단골 손님 왔네! 오늘도 든든하게 먹고 가.':n>=R.STAMPS?'도장 다 모았네? 보상 받아 가!':'어서 와! 오늘은 뭘로 줄까?';
 el.innerHTML=`<div class="eodal30"><div class="eoSign30" aria-hidden="true"></div><p class="eoSpeech30">윤곤: ${speech}</p><section class="eoMenu30" aria-label="안주 주문"><h3>안주 주문 <small>보석 ${(save26.gems||0).toLocaleString()}개</small></h3>${R.SHOP.map((m,i)=>`<div class="eoItem30 ${m.gems?'oma32':''}"><img src="assets/yungon/food${m.food}.webp" alt=""><div><b>${m.name}</b><small>${m.gems?'기본 + 전설·레이드 특별 보상':i===0?'제련 조각 위주':i===1?'고급·희귀 장비 기회':'희귀·영웅 장비 기회'}</small></div>${btn(m.price.toLocaleString()+(m.gems?' 보석':' G'),'order30:'+i,'gold21')}</div>`).join('')}<div class="eoLinks30"><small>장비 조각 · 전설 ${save26.gearParts32?.[4]||0}/30 · 레이드 ${save26.gearParts32?.[5]||0}/50</small>${btn('ⓘ 확률 보기','odds30')}</div></section><section class="eoStamp30" aria-label="단골 도장 ${n} / ${R.STAMPS}"><div><b>단골 도장 ${n} / ${R.STAMPS}</b><small>${sh.recruited?'윤곤 영입 완료':'30개 모으면 윤곤 영입'}</small></div><div class="stamps30">${Array.from({length:R.STAMPS},(_,i)=>`<i class="${i<n?'on30':''}"></i>`).join('')}</div>${btn(sh.recruited?'영입 완료':'보상 받기','regular30',sh.recruited||n<R.STAMPS?'':'gold21')}</section></div>`;
 for(let b of el.querySelectorAll('[data-act21^="order30:"]')){const m=R.SHOP[+b.dataset.act21.split(':')[1]];b.disabled=(m.gems?(save26.gems||0):save26.gold)<m.price;}el.querySelector('[data-act21="regular30"]').disabled=sh.recruited||n<R.STAMPS;return;}
if(screen==='character'||screen==='prepare'){renderChar28(el,id,w,an,q,preview);return;}
if(screen==='equipment'){
 if(slot26!=='weapon'&&WR()){renderWear27(el,id,an);return;}
 let current=itemFor26(id),list=[{id:'fist',type:'fist',grade:-1,lv:0},...save26.bag].filter(i=>(showAll||canEquip(id,i.type))&&(filter==='all'||kind(i.type)===filter)&&(gradeFilter26==='all'||String(i.grade)===gradeFilter26));
 if(!list.some(i=>i.id===detailId26))detailId26=list.find(i=>i.id===current?.id)?.id||list[0]?.id||'fist';let it=getItem26(detailId26),dw=it?.type||'fist';detail=dw;let v=itemProfile26(dw,id,it),ok=canEquip(id,dw)&&(!it||!owner26(it.id)||owner26(it.id)===id),same=it?current?.id===it.id:!current;
 const cmp=(n,a,b,dec=0,invert=false)=>{let d=a-b;return `<div class="compareRow22"><span>${n}</span><b>${b.toFixed(dec)}</b><b class="${d===0?'':(invert?d<0:d>0)?'deltaUp21':'deltaDown21'}">${a.toFixed(dec)}</b><small class="${d===0?'':(invert?d<0:d>0)?'deltaUp21':'deltaDown21'}">${d===0?'—':(d>0?'+':'')+d.toFixed(dec)}</small></div>`};
 let count=[...picked26].filter(k=>eligible26(getItem26(k))&&getItem26(k).lv===0).length;
 const up=upgradeState30(it,true);
 el.innerHTML=`<div class="equip22"><div class="pane21 compare22"><div class="heading21"><h3>장비 비교</h3><span class="muted21">${an}</span></div><div class="compareArt22"><div class="${current?gradeCls27(current):''}"><img src="${wp(w)}" alt=""><small>현재 착용</small><b>${wName(w,current?.grade)}${current?' +'+current.lv:''}</b></div><span>→</span><div class="candidate22 ${it&&it.id!=='fist'?gradeCls27(it):''}"><img src="${wp(dw)}" alt=""><small>${same?'장착 중':ok?'선택 장비':'착용 제한'}</small><b>${wName(dw,it?.grade)}${it?' +'+it.lv:''}</b></div></div><div class="compareRow22 compareHead22"><span>능력치</span><b>현재</b><b>선택</b><small>변화</small></div>${cmp('DPS',v.dps,q.dps,1)}${cmp('사거리',v.range,q.range)}${cmp('타격 대상',v.maxTargets,q.maxTargets)}${cmp('공격 주기',v.dur,q.dur,2,true)}${cmp('무기 치명타 확률 %',WeaponRenew36.stat(it,selectedActor).crit||0,WeaponRenew36.stat(current,selectedActor).crit||0,2)}${cmp('무기 치명타 피해 %p',WeaponRenew36.stat(it,selectedActor).critDmg||0,WeaponRenew36.stat(current,selectedActor).critDmg||0,2)}<div class="muted21">${WeaponRenew36.describe(it,selectedActor)} · ${Object.entries(WeaponRenew36.stat(it,selectedActor)).map(([k,val])=>(Wear27.LABEL[k]||k)+' +'+val+'%').join(' · ')}</div><div class="muted21 damage22">타격별 피해 ${v.damage.map(x=>Number(x.toFixed(2))).join(' / ')}</div>${up.html}<div class="actions21 gearActions26">${btn(same?'장착 중':'장착','equip','gold21')}${btn('강화','upgrade26')}${btn('분해','dismantle26')}</div><div class="muted21">강화 재화 · 보유 / 필요</div></div><div class="pane21 inventory22">${inventoryHead30('무기',list.length)}${slotTabs27()}<div class="tabs21 filters22">${[['all','전체'],['melee','근접'],['ranged','원거리'],['magic','마법']].map(([k,n])=>btn(n,'filter:'+k,filter===k?'active21':'')).join('')}</div><div class="bulk26"><label>등급 <select id="grade26"><option value="all">전체</option>${grades26.map((n,i)=>`<option value="${i}" ${gradeFilter26===String(i)?'selected':''}>${n}</option>`).join('')}</select></label>${btn(multi26?'선택 취소':'다중 선택','multi26')}${multi26?btn('전체 선택','all26')+btn('선택 분해 '+count,'bulkDismantle26','gold21'):''}</div><div class="itemGrid21">${list.map(i=>`<button class="item21 ${i.id!=='fist'?gradeCls27(i):''} ${i.id===detailId26?'active21':''} ${current?.id===i.id?'worn22':''} ${picked26.has(i.id)?'picked26':''}" data-act21="item26:${i.id}" data-type="${i.type}" ${multi26&&(!eligible26(i.id==='fist'?null:i)||i.lv>0)?'disabled':''}><img src="${wp(i.type)}" style="filter:${WeaponRenew36.filter(i.grade)}" alt=""><b>${wName(i.type,i.grade)}${i.id==='fist'?'':' +'+i.lv}</b><small>${i.id==='fist'?'기본 공격':owner26(i.id)?aName(owner26(i.id))+' 장착':grades26[i.grade]+' · '+(canEquip(id,i.type)?'착용 가능':'착용 제한')}</small>${multi26&&picked26.has(i.id)?'<i class="check26">✓</i>':''}</button>`).join('')||'<p class="muted21">해당 장비 없음</p>'}</div></div></div>`;
 $('grade26').onchange=e=>{gradeFilter26=e.target.value;render();};el.querySelector('[data-act21="equip"]').disabled=!ok||same||multi26;el.querySelector('[data-act21="upgrade26"]').disabled=up.blocked||multi26||!!(owner26(it.id)&&owner26(it.id)!==id);el.querySelector('[data-act21="dismantle26"]').disabled=!eligible26(it)||multi26;let bulk=el.querySelector('[data-act21="bulkDismantle26"]');if(bulk)bulk.disabled=!count;return;}
if(screen==='events'&&window.Mission28){renderEvents28(el);return;}
if(screen==='notices'){const receipt=gearReceipt29();el.innerHTML=`<div class="settings28 receiptPanel31">${receipt||'<section class="card28"><h3>공지사항</h3><p>표시할 공지사항이 없습니다.</p></section>'}</div>`;return;}
if(screen==='events'){el.innerHTML=`<div class="pane21 empty22"><h3>이벤트</h3><p>현재 진행 중인 이벤트가 없습니다.</p>${btn('로비로','screen:lobby')}</div>`;return;}
if(screen==='settings'){const tog=(n,on,act)=>`<div class="set28"><span>${n}</span><button class="switch28 ${on?'on28':''}" data-act21="${act}" role="switch" aria-checked="${on}" aria-label="${n}"><i></i><b>${on?'ON':'OFF'}</b></button></div>`;
 const tab=(k,n)=>`<button type="button" class="btn21 ${settingsTab31===k?'active21':''}" data-act21="settingsTab31:${k}" aria-pressed="${settingsTab31===k}">${n}</button>`;
 el.innerHTML=`<div class="settings28"><nav class="settingsTabs31" aria-label="설정 분류">${tab('combat','전투')}${tab('sound','사운드')}</nav>${settingsTab31==='combat'?`<section class="card28 settingsPanel31"><h3>⚔ 전투</h3><div class="set28"><span>카메라 배율</span><input id="zoom22" aria-label="카메라 배율" type="range" min="0.6" max="1.15" step="0.05" value="${viewZoom15}"><b id="zoomValue22">${viewZoom15.toFixed(2)}×</b></div>${tog('자동 공격',auto,'auto')}</section>${window.QAMode?.on?'<section class="card28 qaCard30 settingsPanel31"><h3>QA 모드 켜짐</h3>'+ (qaFundsAllowed36()?btn('QA 재화 충전','qaFunds36','qaOnly30 gold21'):'') +'<p class="muted21">윤곤 잠금 해제 · 테스트 버튼 표시 · 레이드 보스 직접 선택(횟수 무제한). 상단 설정 버튼을 빠르게 3번 누르면 꺼집니다.</p></section>':''}`:`<section class="card28 settings22 settingsPanel31"><h3>♪ 사운드</h3>${tog('전투 효과음',sound15,'sound')+btn('타격음 테스트','soundTest31','')}</section>`}</div>`;const zoom=$('zoom22');if(zoom)zoom.oninput=e=>{viewZoom15=+e.target.value;window.savePrefs24();$('zoomValue22').textContent=viewZoom15.toFixed(2)+'×';};}}
// 4차: 전투 복귀 없음. 진행 중인 판에서 로비로 가면 경고 → 확정 시 이번 판의 기록·보상·미션 진행을 버린다.
// 끝난 판(결과 화면)에서 로비로 가는 건 포기가 아니다.
function running30(){if(!hasBattle||enemyFailed||ended14)return false;if(enemyMode.startsWith('raid_')){const R=window.RaidCore?.R;return !!R&&!R.ended;}return !settled26;}
let exiting30=false;
function abandon30(){settled26=true;window.Mission28?.dropRun();const R=window.RaidCore?.R;if(R)R.ended=true;gold14=0;enemyPause=true;ended14=true;clearInput();try{cancelCast();}catch(_){}}
function enter30(s){if(hasBattle)remember();persist26();selectedActor=QAActor.active;if(locked30(selectedActor))selectedActor='donggi';hasBattle=false;pause14=true;clearInput();ui('modal14').hidden=true;root.hidden=false;go(s,null,true);}
function open(s='lobby'){if(!root.hidden){go(s);return true;}
 if(running30()&&window.Renew30){if(exiting30)return false;exiting30=true;const was=pause14,raid=enemyMode.startsWith('raid_');pause14=true;clearInput();
  Renew30.confirm({title:'전투 포기',body:'<p>지금 나가면 이번 전투에서 쌓은 기록과 획득한 보상이 모두 사라집니다. 나가시겠어요?</p>'+(raid?'<p><b>사용한 레이드 도전 횟수는 복구되지 않습니다.</b></p>':''),ok:'나가기',cancel:'취소',danger:true}).then(yes=>{exiting30=false;if(!yes){pause14=was;return;}abandon30();enter30(s);});
  return false;}
 enter30(s);return true;}
// Menu is authoritative for pause, even when a character change calls reset().
const oldStep24=step;step=function(dt){if(!root.hidden){pause14=true;return;}return oldStep24(dt);};
// Menu selection is synchronous. Only starting combat requires loading a rig.
async function ensureActor25(id, token){
  while(loadJob){try{await loadJob;}catch(_){}if(token!==launchToken)return false;}
  if(QAActor.active===id)return true;
  const job=Promise.resolve().then(()=>QAActor.change(id));loadJob=job;
  try{return await job;}finally{if(loadJob===job)loadJob=null;}
}
async function close(start=null){
  if(!start)return false;   // 4차: 전투 복귀 없음
  if(busy||!['wave','raid_jichan','raid_jiyoung','story'].includes(start))return false;
  if(locked30(selectedActor)){warn(lockMsg30(selectedActor));return false;}
  const raidBoss=start.startsWith('raid_')?start.slice(5):null;
  if(raidBoss&&window.Renew30){const t=Renew30.raidToday(),g=Renew30.raidGate(t);if(g){warn(g);return false;}if(!window.QAMode?.on&&(!raidBanner30||raidBanner30.day!==t.day||raidBanner30.boss!==raidBoss)){raidBanner30=null;go('raidIntro','raid');warn('오늘의 레이드가 바뀌었습니다. 다시 확인하세요.');return false;}}
  const token=++launchToken,id=selectedActor,w=selectedWeapon();busy=true;hasBattle=false;
  let notice,slow,changed=false,raidEntry=null;
  raidEntryPending=!!raidBoss;
  try{
    if(raidBoss)notice=raidEntryNotice();
    render();warn(raidBoss?'':'전투 모델 불러오는 중… 메뉴 이동 가능');
    const ok=await ensureActor25(id,token);
    if(token!==launchToken)return false;
    if(!ok||QAActor.active!==id)throw Error('캐릭터 모델 로드 실패');
    // 레이드: 마지막 입장 확정 순간에 날짜·보스·횟수를 다시 확인하고 1회 차감 (배너·선택 화면은 차감 없음)
    if(raidBoss&&window.Renew30){
      const status=notice.querySelector('span');
      status.textContent='서버 확인 후 자동으로 전투가 시작돼요.';
      slow=setTimeout(()=>{status.textContent='서버 응답을 기다리고 있어요. 화면을 닫지 마세요.';},4000);
      const r=await Renew30.raidEnter(raidBoss,raidBanner30?.day);if(token!==launchToken)return false;if(!r.ok){if(r.changed){raidBanner30=null;changed=true;}throw Error(r.msg);}raidEntry=r;}
    window.Mission28?.dropRun();
    clearInput();document.activeElement?.blur();cancelCast();if(!setWeapon(w))throw Error('장비 장착 실패');
    window.StoryRun30?.clear();const em30=start==='story'?'wave':start;enemyMode=em30;ui('enemyMode').value=em30;if(raidBoss)window.RaidCore?.setEntryHP(raidBoss,raidEntry?.maxHP,raidEntry?.startedHP);reset();if(start==='story')window.StoryRun30?.begin();settled26=false;hasBattle=true;previousPause=false;previousModal24=true;root.hidden=true;ui('modal14').hidden=true;pause14=false;return true;
  }catch(e){if(token===launchToken){root.hidden=false;pause14=true;console.error(e);if(changed){raidEntryPending=false;busy=false;go('raidIntro','raid');}warn('전투 시작 실패: '+e.message+(raidBoss?' · 남은 횟수를 확인해 주세요.':' · 다시 시도하세요.'));}return false;}
  finally{clearTimeout(slow);notice?.remove();if(raidBoss){window.RaidCore?.setEntryHP(null);raidEntryPending=false;}if(token===launchToken){busy=false;if(!root.hidden)render();}if(!root.hidden)pause14=true;}
}
root.addEventListener('click',e=>{if(raidEntryPending){e.preventDefault();e.stopImmediatePropagation();}},true);
root.addEventListener('click',e=>{let b=e.target.closest('[data-act21]');if(!b||b.disabled)return;let [cmd,k]=b.dataset.act21.split(':');warn('');if(cmd==='sweep39')return sweep39(k);if(cmd==='qaFunds36'){if(!qaFundsAllowed36())return;const r=qaFunds36();render();warn(r.ok?'QA 재화 충전 완료':'QA 재화 저장 실패 · 다른 탭을 닫고 새로고침해 주세요.');return;}if(click28(cmd,k)||wearClick27(cmd,k))return;if(cmd==='screen')go(k);else if(cmd==='settingsTab31'&&['combat','sound'].includes(k)){settingsTab31=k;render();}else if(cmd==='mode'){if(k==='raid')go('raidIntro','raid');else if(k==='wave')go('prepare',k);else if(k==='minigame')openMinigameHub42();else if(k==='ring')location.replace(new URL('sparring-ring.html?v=20261229-v29-ring-r55',location.href).href);else if(k==='pvp')window.top.location.href=new URL('pvp.html',location.href).href;}else if(cmd==='mission30'){evTab28='daily';go('events');}else if(cmd==='filter'){filter=k;render();}else if(cmd==='toggle'){showAll=!showAll;render();}else if(cmd==='weaponTip'){currentTip26();}else if(cmd==='dialogClose'){$('dialog26').hidden=true;}else if(cmd==='item26'){if(multi26){if(eligible26(getItem26(k))&&getItem26(k).lv===0){if(picked26.has(k))picked26.delete(k);else picked26.add(k);}}else detailId26=k;let pos=root.querySelector('.inventory22')?.scrollTop||0;render();root.querySelector('.inventory22').scrollTop=pos;}else if(cmd==='multi26'){multi26=!multi26;picked26.clear();render();}else if(cmd==='all26'){for(let b of root.querySelectorAll('[data-act21^="item26:"]')){let i=getItem26(b.dataset.act21.split(':')[1]);if(eligible26(i)&&i.lv===0)picked26.add(i.id);}render();}else if(cmd==='upgrade26'){const i=getItem26(detailId26);if(!upgradeState30(i,true).blocked)upgradeDialog27(i,true);}else if(cmd==='doUpgrade26'){attemptUpgrade31(k,true);}else if(cmd==='dismantle26'||cmd==='bulkDismantle26'){let ids=cmd==='dismantle26'?[detailId26]:[...picked26];let items=ids.map(getItem26).filter(i=>eligible26(i)&&(cmd!=='bulkDismantle26'||i.lv===0));if(!items.length)return;dialog26('장비 분해',`<p>${items.length}개 장비를 분해합니다. 복구할 수 없습니다.</p>${stat('제련 조각 획득','+'+items.reduce((n,i)=>n+1+i.grade+Math.floor(i.lv/2),0))}<p class="muted21">착용·잠금·레이드 장비 제외. 제작 재료는 아직 미연동.</p>`,'doDismantle26:'+items.map(i=>i.id).join(','));}else if(cmd==='doDismantle26'){let ids=k.split(','),items=ids.map(getItem26);$('dialog26').hidden=true;if(!items.every(eligible26))return;save26.shards+=items.reduce((n,i)=>n+1+i.grade+Math.floor(i.lv/2),0);save26.bag=save26.bag.filter(i=>!ids.includes(i.id));picked26.clear();persist26();render();warn('분해 완료');}else if(cmd==='equip'){let i=getItem26(detailId26),w=i?.type||'fist';if(!canEquip(selectedActor,w)||(i&&owner26(i.id)&&owner26(i.id)!==selectedActor)){warn('현재 장착할 수 없습니다.');return;}cancelLaunch();hasBattle=false;if(i)save26.equip[selectedActor]=i.id;else delete save26.equip[selectedActor];persist26();render();warn('장착 완료');}else if(cmd==='actor'&&k!==selectedActor){if(!actorIds.includes(k))return;if(locked30(k)){warn(lockMsg30(k));return;}cancelLaunch();selectedActor=k;hasBattle=false;detail=selectedWeapon();detailId26=itemFor26(k)?.id||'fist';multi26=false;picked26.clear();render();}else if(cmd==='start')void close(k);else if(cmd==='qaWave30')qaWaveDialog30();else if(cmd==='qaWaveGo30')void qaWaveGo30();else if(cmd==='cancelStart'){cancelLaunch();render();warn('전투 시작 취소');}else if(cmd==='soundTest31'){if(!sound15){warn('전투 효과음을 먼저 켜 주세요.');return;}const ok=window.CombatAudio31?.test(),q=window.CombatAudio31?.status();warn(ok?'타격음 재생 · '+(q.route==='web'?'기본':'예비')+' 경로':'소리를 못 냈어요 · '+(q?.context||'')+' '+(q?.error||'')+' — 한 번 더 눌러 주세요.');}else if(cmd==='sound'){sound15=!sound15;window.savePrefs24();render();}else if(cmd==='auto'){ui('auto').click();render();}});
$('back21').onclick=()=>{if(!$('dialog26').hidden){$('dialog26').hidden=true;return;}back23()};window.addEventListener('keydown',e=>{if(!root.hidden){e.stopImmediatePropagation();if(e.key==='Escape')$('back21').click();}},true);
let entry=document.createElement('button');entry.id='openMenu21';entry.textContent='로비';entry.onclick=()=>open('lobby');stage14.append(entry);const resultHome24=document.createElement('button');resultHome24.id='resultHome24';resultHome24.textContent='로비로';resultHome24.onclick=()=>open('lobby');ui('pauseActions14').append(resultHome24);
window.menuQA21={open,close,refresh:render,petPreview:()=>root.hidden?null:mode,startStory:a=>{if(busy||!actorIds.includes(a))return false;selectedActor=a;return close('story');},screen:()=>screen,show:go,get:()=>({screen,actor:selectedActor,weapon:selectedWeapon(),loadedActor:QAActor.active,loadedWeapon:weapon,detail,open:!root.hidden,paused:pause14,hasBattle,busy,equipOrigin,mode,history:history23.map(v=>({...v}))}),inventory:()=>JSON.parse(JSON.stringify(save26)),markers:()=>markerData21()};
// Off-screen priority markers use camera world-to-screen, exclude dead/on-screen units.
function markerData21(){if(enemyMode!=='wave'||exit14||travel17||ended14)return [];let list=targs.filter(d=>eligible(d)&&immune19(d)&&d.kind!=='snorlax19');let off=list.map(d=>({d,x:cam.x+d.x*cam.z,y:cam.y+(d.y-45*enemyScale19(d))*cam.z})).filter(o=>o.x<0||o.x>960||o.y<0||o.y>600);let bosses=off.filter(o=>o.d.boss18||['teacher','costumeBoss','jichanWave'].includes(o.d.kind));let elites=off.filter(o=>o.d.kind.endsWith('_elite')).sort((a,b)=>Math.hypot(a.d.x-p.x,a.d.y-p.y)-Math.hypot(b.d.x-p.x,b.d.y-p.y));return [...bosses.slice(0,1),...elites.slice(0,1)].map(o=>{let dx=o.x-480,dy=o.y-300,ratio=Math.min(404/(Math.abs(dx)||.0001),204/(Math.abs(dy)||.0001));return {x:480+dx*ratio,y:300+dy*ratio,angle:Math.atan2(dy,dx),boss:bosses.includes(o),name:bosses.includes(o)?enemyProfile18(o.d).name:'정예',dist:Math.round(Math.hypot(o.d.x-p.x,o.d.y-p.y)),id:o.d.id};});}
let oldDraw=draw;draw=function(){if(!root.hidden)return;oldDraw();if(!last)return;let markers=markerData21();if(markers.length===2&&Math.hypot(markers[0].x-markers[1].x,markers[0].y-markers[1].y)<100){markers.pop();}for(let m of markers){Object.assign(m,window.HudLayout?.avoid(m.x,m.y));c.save();c.translate(m.x,m.y);c.rotate(m.angle);c.fillStyle=m.boss?'#ed675b':'#f2c661';c.strokeStyle='#342721';c.lineWidth=5;c.beginPath();c.moveTo(23,0);c.lineTo(-12,-12);c.lineTo(-5,0);c.lineTo(-12,12);c.closePath();c.stroke();c.fill();c.restore();c.save();c.font='bold 13px system-ui';c.textAlign='center';c.fillStyle=m.boss?'#ffd0c7':'#ffdf87';c.strokeStyle='#1a2029';c.lineWidth=4;c.strokeText(m.name,m.x,m.y+27);c.fillText(m.name,m.x,m.y+27);c.restore();}};
let boot=ui('boot15');let initial=()=>{if(boot.hidden){observer.disconnect();const _is=new URLSearchParams(location.search).get('screen');open(_is==='battle'?'battle':'title');}};let observer=new MutationObserver(initial);observer.observe(boot,{attributes:true,attributeFilter:['hidden']});initial();
})();

// R41: same-origin runner bridge; no credentials or inventory exported to the iframe.
function openMinigameHub42(){
 if(document.getElementById('juyeopMinigameHub42')||document.getElementById('juyeopMinigame40'))return;
 const host=document.getElementById('menu21');if(!host)return;
 const overlay=document.createElement('section');
 overlay.id='juyeopMinigameHub42';
 overlay.setAttribute('aria-label','미니게임 선택');
 overlay.style.cssText='position:absolute;inset:0;z-index:9390;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(15,23,42,0.82);backdrop-filter:blur(5px);touch-action:manipulation;';
 const card=document.createElement('div');
 card.style.cssText='width:100%;max-width:560px;background:#1e1b2e;border:3px solid #0f172a;border-radius:22px;padding:18px;color:#fff;box-shadow:0 20px 50px rgba(0,0,0,0.55);';
 card.innerHTML=`
  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:14px;">
   <div>
    <div style="font-size:11px;font-weight:800;color:#93c5fd;">주엽공고 라이브 · 미니게임</div>
    <h2 style="margin:2px 0 0;font-size:20px;font-weight:900;color:#fde68a;">플레이할 미니게임 선택</h2>
   </div>
   <button type="button" id="hubClose42" class="btn21" style="min-height:38px;padding:4px 12px;">✕ 닫기</button>
  </div>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(215px,1fr));gap:12px;">
   <button type="button" id="hubPickRunner42" style="text-align:left;padding:15px;border-radius:16px;border:2px solid #38bdf8;background:linear-gradient(135deg,#0c4a6e,#1e293b);color:#fff;cursor:pointer;">
    <div style="font-size:24px;margin-bottom:6px;">🏃</div>
    <div style="font-size:16px;font-weight:900;color:#7dd3fc;">러닝 게임 (캠퍼스 러시)</div>
    <div style="font-size:12px;color:#e2e8f0;margin-top:4px;line-height:1.4;">장애물을 피해 달리는 스피드 런 · 본편 보상 &amp; 랭킹</div>
   </button>
   <button type="button" id="hubPickDefense42" style="text-align:left;padding:15px;border-radius:16px;border:2px solid #fbbf24;background:linear-gradient(135deg,#78350f,#1e293b);color:#fff;cursor:pointer;">
    <div style="font-size:24px;margin-bottom:6px;">⚡</div>
    <div style="font-size:16px;font-weight:900;color:#fde68a;">운빨 포켓몬 디펜스</div>
    <div style="font-size:12px;color:#e2e8f0;margin-top:4px;line-height:1.4;">소환·진화·시너지·신화 조합 · 실시간 랭킹 연동</div>
   </button>
  </div>`;
 overlay.append(card);
 host.append(overlay);
 const closeHub=()=>overlay.remove();
 card.querySelector('#hubClose42').addEventListener('click',closeHub);
 card.querySelector('#hubPickRunner42').addEventListener('click',()=>{closeHub();openMinigame40('runner');});
 card.querySelector('#hubPickDefense42').addEventListener('click',()=>{closeHub();openMinigame40('defense');});
}

function openMinigame40(kind='runner'){
 if(document.getElementById('juyeopMinigame40'))return;
 const host=document.getElementById('menu21');if(!host)return;
 const isDefense=kind==='defense';
 const shell=document.createElement('section');shell.id='juyeopRunnerShell42';shell.setAttribute('aria-label',isDefense?'운빨 포켓몬 디펜스':'미니게임');
 shell.style.cssText='position:absolute;inset:0;z-index:9400;display:flex;flex-direction:column;overflow:hidden;background:'+(isDefense?'#0f172a':'#ebe6dc')+';touch-action:manipulation;';
 const bar=document.createElement('div');bar.className='top21';bar.id='runnerBar42';bar.style.cssText='flex:0 0 auto;display:flex;align-items:center;gap:9px;min-height:42px;padding:4px 10px;z-index:1;';
 const leave=document.createElement('button');leave.type='button';leave.className='btn21';leave.id='runnerReturn42';leave.textContent='← 미니게임 목록';leave.style.cssText='min-height:40px;padding:5px 10px;white-space:nowrap;touch-action:manipulation;';
 const title=document.createElement('h2');title.textContent=isDefense?'미니게임 · 운빨 포켓몬 디펜스':'미니게임 · 캠퍼스 러시';title.style.cssText='margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
 bar.append(leave,title);shell.append(bar);
 const frame=document.createElement('iframe');
 frame.id='juyeopMinigame40';frame.title=isDefense?'운빨 포켓몬 디펜스':'캠퍼스 러시';frame.setAttribute('allow','autoplay; fullscreen');frame.setAttribute('allowfullscreen','');
 frame.style.cssText='display:block;flex:1 1 0;min-height:0;width:100%;border:0;background:'+(isDefense?'#0f172a':'#e9e4d8')+';touch-action:manipulation;';
 frame.src=new URL(isDefense?'../minigames/pokemon-defense/index.html?from=lobby&shell=42&v=20261229-v29-ring-r55':'../minigames/campus-rush/index.html?from=lobby&shell=42&v=20261229-v29-ring-r55',document.baseURI).href;
 let closed=false;
 function closeRunner42(){if(closed)return;closed=true;window.removeEventListener('message',onMessage);shell.remove();if(!root.hidden)render();window.focus();}
 leave.addEventListener('pointerup',e=>{e.preventDefault();e.stopPropagation();closeRunner42();openMinigameHub42();});
 leave.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();closeRunner42();openMinigameHub42();});
 const owned=()=>Object.keys(window.Story30?.NAME||{}).filter(id=>window.Story30.owned(id));
 const rankEnabled=()=>!!window.RankServer30?.CFG?.enabled&&!window.localQA36&&!window.Save26?.transferQA&&!window.QAMode?.on;
 const send=msg=>{if(!closed)frame.contentWindow?.postMessage(msg,location.origin)};
 const onMessage=async e=>{
  if(closed||e.origin!==location.origin||e.source!==frame.contentWindow)return;
  const m=e.data||{};
  if(m.type==='juyeop-minigame-close'){closeRunner42();return}
  if(m.type==='juyeop-minigame-switch'){closeRunner42();openMinigame40(m.target==='defense'?'defense':'runner');return}
  if(m.type==='juyeop-runner-screen'||m.type==='juyeop-defense-screen'){bar.style.display=m.playing===true?'none':'flex';return}
  if(m.type==='juyeop-runner-ready'){send({type:'juyeop-runner-roster',owned:owned(),preferred:window.menuQA21?.get().actor,rankEnabled:rankEnabled()});return}
  if(m.type==='juyeop-defense-ready'){
   const prof=window.RankServer30?.profile?.()||{};
   send({type:'juyeop-defense-init',nickname:prof.nickname||'',rankEnabled:rankEnabled(),assets:{tornado:'../../v29/assets/fx30/skTornado.png'}});
   return;
  }
  if(m.type==='juyeop-defense-rpc'&&m.id){
   const reply=(ok,data,error)=>send({type:'juyeop-defense-response',id:m.id,ok,data,error});
   try{
    if(!rankEnabled())throw Error('랭킹 비활성');
    const d=m.payload||{},api=window.RankServer30;
    if(m.op==='board'){reply(true,await api.defenseBoard42());return}
    if(m.op==='start'){const a=await api.defenseStart42(d.mode);reply(true,{attemptId:a.attemptId});return}
    if(m.op==='submit'){const result=await api.defenseSubmit42({attemptId:d.attemptId,mode:d.mode,wave:d.wave,kills:d.kills,durationMs:d.durationMs});reply(true,result);return}
    throw Error('지원하지 않는 요청')
   }catch(err){reply(false,null,String(err.message||'서버 연결 실패'))}
   return;
  }
  if(m.type==='juyeop-runner-finish'){
   window.Mission28?.onRunner?.();
   const day=window.Renew30?.kstDay?.()||new Date(Date.now()+9*3600000).toISOString().slice(0,10);
   const rr=save26.runnerReward30?.day===day?save26.runnerReward30:{day,count:0};
   let rewardText='';
   if(rr.count<3){
    const score=Math.max(0,Number(m.score)||0);
    const gold=100+Math.min(200,Math.floor(score/10));
    const shards=1;
    rr.count++;save26.runnerReward30=rr;save26.gold+=gold;save26.shards+=shards;persist26();
    rewardText=`본편 보상 지급 · 골드 +${gold} · 제련 조각 +${shards} (${rr.count}/3)`;
   }else{
    rewardText='오늘의 본편 보상(3/3) 수령 완료 · 일일 미션 반영';
   }
   send({type:'juyeop-runner-reward',text:rewardText});
   window.Renew30?.toast?.(rewardText);
   return;
  }
  if(m.type!=='juyeop-runner-rpc'||!Number.isSafeInteger(m.requestId))return;
  const reply=(ok,data,error)=>send({type:'juyeop-runner-response',requestId:m.requestId,ok,data,error});
  try{
   if(!rankEnabled())throw Error('랭킹 비활성');
   const d=m.data||{},api=window.RankServer30;
   if(m.action==='board'){reply(true,await api.runnerBoard41());return}
   if(!owned().includes(d.character))throw Error('보유하지 않은 캐릭터');
   if(m.action==='start'){const a=await api.runnerStart41(d.character);reply(true,{attemptId:a.attemptId});return}
   if(m.action==='submit'){const result=await api.runnerSubmit41({attemptId:d.attemptId,character:d.character,score:d.score,distance:d.distance,pills:d.pills,kills:d.kills,durationMs:d.durationMs});reply(true,result);return}
   throw Error('지원하지 않는 요청')
  }catch(err){reply(false,null,String(err.message||'서버 연결 실패'))}
 };
 window.addEventListener('message',onMessage);shell.append(frame);host.append(shell);frame.addEventListener('load',()=>{if(!closed)frame.contentWindow?.focus()});
}