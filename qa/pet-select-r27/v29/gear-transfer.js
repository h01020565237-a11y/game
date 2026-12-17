// Shared v1 quote. Do not use old shards (raid fragments) as new refining currency.
function jyGearQuote1(items) {
  if (!Array.isArray(items) || !items.length || items.length>20000) throw Error('INVALID_BAG');
  const gold=[100,180,300,450,650,900,1250,1700,2300,3100], stones=[1,2,3,5,7,10,14,19,25,32];
  const result={count:items.length,baseGold:0,upgradeGold:0,stones:0,mats:[0,0,0],held:[0,0],heldExclusive:[0,0],exclusiveReview:0};
  const ids=new Set();
  for(const row of items){
    if(!Array.isArray(row)||row.length!==5)throw Error('INVALID_ITEM');
    const [id,slot,g,lv,ex]=row;
    if(typeof id!=='string'||!id||id.length>256||ids.has(id)||![slot,g,lv].every(Number.isInteger)||slot<0||slot>3||g<0||g>5||lv<0||lv>10||typeof ex!=='boolean')throw Error('INVALID_ITEM');
    ids.add(id);
    for(let l=0;l<lv;l++){result.upgradeGold+=gold[l];result.stones+=stones[l];}
    if(g>=4){result.held[g-4]++;if(ex)result.heldExclusive[g-4]++;continue}
    const mul=ex&&slot!==0&&g>=2?1.5:1;
    if(ex&&mul===1)result.exclusiveReview++;
    result.baseGold+=[300,800,2000,4500][g]*mul;
    if(g)result.mats[g-1]+=[0,6,8,10][g]*mul;
  }
  return result;
}
function jyGearRows1(old) {
  if(!old||!Array.isArray(old.bag)||!old.equip||typeof old.equip!=='object'||Array.isArray(old.equip))throw Error('INVALID_BAG');
  const ids=new Set(old.bag.map(i=>i.id));
  for(const slots of Object.values(old.equip))for(const id of Object.values(slots||{}))if(id!=null&&!ids.has(id))throw Error('MISSING_ITEM');
  return old.bag.map(i=>[i.id,i.slot,i.grade,i.lv,!!i.weaponChar]);
}
async function jyBase1({api,read,send,uuid,player,qa}){
  const key='gear-v1:'+player, s=api.get();
  const check=()=>{if(!api.current()||read('battlelab.profile')?.playerId!==player)throw Error('STALE')};
  function commit(fn){check();if(!api.tx(fn).ok)throw Error('SAVE_FAILED')}
  check();
  let rec=s.gearTransfer1;
  if(rec&&(rec.key!==key||rec.qa!==qa))throw Error('WRONG_OWNER');
  if(rec?.stage==='done')return null;
  let fresh=false;
  if(!rec||rec.stage==='pending'){
    const old=read('battlelab.season2.gear.v1');
    if(!rec&&(!old||old.bag?.length===0))return null;
    const items=jyGearRows1(old), local=jyGearQuote1(items);
    if(!rec){
      const ticket=uuid();
      commit(()=>{s.gearTransfer1={key,qa,ticket,stage:'pending'}});
      rec=s.gearTransfer1;
    }
    const response=qa?{ok:true,key,quote:local}:await send({action:'gear_claim_v1',ticket:rec.ticket,items});
    if(!response.ok||response.key!==key||JSON.stringify(response.quote)!==JSON.stringify(local))throw Error(response.error||'QUOTE');
    if(JSON.stringify(jyGearRows1(read('battlelab.season2.gear.v1')))!==JSON.stringify(items))throw Error('GEAR_CHANGED');
    commit(()=>{
      if(s.gearTransfer1!==rec||rec.stage!=='pending')throw Error('STALE');
      const add=(o,k,n)=>{if(!Number.isSafeInteger(o[k])||o[k]<0||!Number.isSafeInteger(o[k]+n))throw Error('BAD_BALANCE');o[k]+=n};
      add(s,'gold',local.baseGold+local.upgradeGold);
      add(s,'shards',local.stones);
      ['고급','희귀','영웅'].forEach((k,i)=>add(s.wear.mats,k,local.mats[i]));
      s.gearTransfer1={...rec,stage:qa?'done':'credited',quote:local,at:Date.now()};
    });
    fresh=true;rec=s.gearTransfer1;
  }
  if(rec.stage==='credited'){
    const r=await send({action:'gear_ack_v1',ticket:rec.ticket});
    if(!r.ok||r.key!==key)throw Error('ACK');
    commit(()=>{s.gearTransfer1.stage='done'});
  }
  if(s.gearTransfer1.stage!=='done')throw Error('INVALID_STATE');
  return {fresh,quote:s.gearTransfer1.quote};
}
// v1 already refunded every upgrade. Only the two withheld base values are due.
function jyExtra2(q){
  const [legend,raid]=q.held;
  return {gold:7000*legend+9500*raid,hero:12*legend+14*raid};
}
function jyRetire2(storage,player,ticket,items){
  const key='battlelab.season2.gear.v1',backup='juyeop.archive.gear.v2.'+player;
  const raw=storage.getItem(key),old=JSON.parse(raw);
  if(old?.retired2===ticket)return;
  if(!old||JSON.stringify(jyGearRows1(old))!==JSON.stringify(items))throw Error('GEAR_CHANGED');
  const prior=storage.getItem(backup);
  if(prior!==null&&prior!==raw)throw Error('BACKUP_CONFLICT');
  if(prior===null)storage.setItem(backup,raw);
  if(storage.getItem(backup)!==raw||storage.getItem(key)!==raw)throw Error('GEAR_CHANGED');
  storage.setItem(key,JSON.stringify({...old,bag:[],equip:{},retired2:ticket}));
}
async function jyGearRun1(opts){
  const {api,read,send,uuid,player,qa,storage}=opts,s=api.get(),key='gear-v2:'+player;
  const first=await jyBase1(opts), base=s.gearTransfer1;
  if(!base||base.stage!=='done')return null;
  const check=()=>{
    if(!api.current()||read('battlelab.profile')?.playerId!==player)throw Error('STALE');
  };
  function commit(fn){check();if(!api.tx(fn).ok)throw Error('SAVE_FAILED')}
  check();
  let r=s.gearTransfer2;
  if(r&&r.key!==key)throw Error('WRONG_OWNER');
  if(r?.stage==='done')return null;
  const prior=read('battlelab.season2.gear.v1');
  if(r?.stage==='confirmed'&&prior?.retired2===r.ticket){
    commit(()=>{r.stage='done'});return null;
  }
  const items=jyGearRows1(prior), original=jyGearQuote1(items);
  if(JSON.stringify(original)!==JSON.stringify(base.quote))throw Error('GEAR_CHANGED');
  const extra=jyExtra2(original);
  if(!r){
    const ticket=uuid();
    commit(()=>{s.gearTransfer2={key,ticket,stage:'pending',combined:!!first}});
    r=s.gearTransfer2;
  }
  if(r.stage==='pending'){
    if(!qa){
      const res=await send({action:'gear_claim_v1',phase:2,ticket:r.ticket,previous:base.ticket,items});
      if(!res.ok||res.key!==key||res.extra?.gold!==extra.gold||res.extra?.hero!==extra.hero)throw Error(res.error||'QUOTE');
    }
    commit(()=>{
      if(r.stage!=='pending'||s.gearTransfer2!==r)throw Error('STALE');
      const gold=s.gold+extra.gold,hero=s.wear.mats.영웅+extra.hero;
      if(!Number.isSafeInteger(gold)||!Number.isSafeInteger(hero))throw Error('BAD_BALANCE');
      s.gold=gold;s.wear.mats.영웅=hero;
      Object.assign(r,{extra,stage:qa?'done':'credited',at:Date.now()});
    });
  }
  if(r.stage==='credited'){
    const reply=await send({action:'gear_ack_v1',phase:2,ticket:r.ticket});
    if(!reply.ok||reply.key!==key)throw Error('ACK');
    commit(()=>{r.stage='confirmed'});
  }
  if(!qa&&r.stage==='confirmed'){
    check();
    jyRetire2(storage,player,r.ticket,items);
    commit(()=>{r.stage='done'});
  }
  if(r.stage!=='done')throw Error('INVALID_STATE');
  const q=base.quote;
  return {quote:{...q,count:r.combined?q.count:q.held[0]+q.held[1],
    baseGold:extra.gold+(r.combined?q.baseGold:0),upgradeGold:r.combined?q.upgradeGold:0,
    stones:r.combined?q.stones:0,mats:q.mats.map((n,i)=>(r.combined?n:0)+(i===2?extra.hero:0))}};
}
if(typeof module!=='undefined'&&module.exports)module.exports={jyGearRun1,jyGearQuote1,jyGearRows1};
if(typeof window!=='undefined' && window.Save26){
  (async()=>{
    const api=window.Save26,qa=api.transferQA;
    const read=k=>JSON.parse(localStorage.getItem(k)||'null');
    const notify=(title,msg)=>{
      const box=document.createElement('dialog');
      box.style.cssText='border:2px solid #30291f;border-radius:14px;background:#fffaf0;color:#30291f;padding:20px;width:min(380px,80vw);max-height:75vh;overflow:auto;font:15px/1.6 sans-serif;white-space:pre-line';
      const h=document.createElement('strong'),p=document.createElement('p'),button=document.createElement('button');
      h.textContent=title;p.textContent=msg;button.textContent='확인';
      button.style.cssText='display:block;width:100%;background:#30352d;color:white;border:none;border-radius:8px;padding:10px';
      button.onclick=()=>box.close();box.onclose=()=>box.remove();box.append(h,p,button);document.body.append(box);box.showModal();
    };
    try{
      const receipt=api.get().gearTransfer1;
      if(api.get().gearTransfer2?.stage==='done')return;
      if(!receipt){
        const legacy=read('battlelab.season2.gear.v1');
        if(!legacy||legacy.bag?.length===0)return;
      }
      const p=read('battlelab.profile');
      if(!p?.playerId||!p.token||!p.nickname||!api.originalProfile||api.originalProfile!==p.playerId)throw Error('PROFILE');
      // Bind this unscoped legacy save before any live request. QA never creates a live binding.
      if(!qa){
        const ownerKey='juyeop.legacyGear.owner.v1',bound=localStorage.getItem(ownerKey);
        if(bound&&bound!==p.playerId)throw Error('WRONG_OWNER');
        if(!bound)localStorage.setItem(ownerKey,p.playerId);
      }
      const send=async body=>{
        if(qa)throw Error('QA_NETWORK');
        const ctrl=new AbortController(), timer=setTimeout(()=>ctrl.abort(),15000);
        try{
          const r=await fetch(RankServer30.CFG.url,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({...body,playerId:p.playerId,token:p.token}),signal:ctrl.signal});
          return await r.json();
        }finally{clearTimeout(timer)}
      };
      const run=()=>jyGearRun1({api,storage:localStorage,read,player:p.playerId,qa,uuid:()=>crypto.randomUUID(),send});
      const out=navigator.locks?await navigator.locks.request('juyeop-gear-v1',run):await run();
      if(!out)return;
      const q=out.quote;
      api.refresh();
      notify(qa?'QA · 장비 환산 모의 지급':'장비 환산 완료',p.nickname+' · '+q.count+'개\n골드 +'+(q.baseGold+q.upgradeGold).toLocaleString()+' · 제련 조각 +'+q.stones+'\n고급 +'+q.mats[0]+' · 희귀 +'+q.mats[1]+' · 영웅 +'+q.mats[2]+'\n\n환산 포함  전설 '+q.held[0]+'개 · 레이드 '+q.held[1]+'개\n강화 비용은 최초 정산 때 한 번만 지급합니다.'+(qa?'\n라이브 계정에는 지급되지 않습니다.':''));
    }catch(e){
      const msg={WRONG_OWNER:'기존 장비와 연결된 계정이 다릅니다.',PROFILE:'기존 계정 정보를 확인할 수 없습니다.',GEAR_RESERVED:'다른 저장본에서 지급을 진행했거나 이미 수령했습니다.',GEAR_DONE:'이 계정은 이미 지급이 완료되었습니다.',ACK:'지급액은 저장됐습니다. 서버 확인만 남았습니다.',STALE:'저장 정보가 변경되었습니다.',GEAR_CHANGED:'기존 장비 목록이 변경되었습니다.',SAVE_FAILED:'저장 공간 또는 저장 상태를 확인하세요.',INVALID_ITEM:'중복되거나 올바르지 않은 장비가 있습니다.',MISSING_ITEM:'착용 장비가 목록에 없습니다.'};
      notify('장비 이전 확인 필요',(msg[e.message]||'저장 정보나 서버 연결을 확인하세요.')+'\n원래 플레이한 기기에서 다시 접속하세요.');
    }
  })();
}
