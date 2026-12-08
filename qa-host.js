/* 통합 QA 빌드 (라이브 index.html 쪽)
   - 새 UI(v22-toon.html)를 라이브 화면 위에 한 겹으로 띄움. 메뉴 상태(모드 선택·로비)일 때만 보이고,
     전투·컷신·결과·라이브 전용 팝업(닉네임·저장 이전·상자 개봉 등)이 뜨면 숨김
   - 새 UI의 버튼은 아래 QAHost 함수로 라이브의 기존 함수를 그대로 부름
     (전투 시작, 장비 착용·강화·잠금·분해·제작, 어달밤 주문·단골 보상, 일일 미션·업적·이벤트 보상,
      랭킹·레이드 보상, 사운드, 닉네임, 저장 이전, QA 모드, 컷신 다시 보기, 스킨)
   - 저장·서버·보상 계산은 전부 라이브 코드가 처리. 이 파일은 저장 데이터를 직접 고치지 않음
     (예외 없음: 잠금 토글도 라이브 gearCommit 안에서 처리) */
(function(){
  const $=id=>document.getElementById(id);
  if(location.protocol==='file:'){ // 더블클릭으로 연 경우: 브라우저가 연결을 막고 게임 파일(assets)도 없음
    const n=document.createElement('div');n.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#0b1222;color:#f5dfaa;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px;font:bold 17px/1.6 system-ui';
    n.textContent='통합 QA 빌드는 파일을 더블클릭해서는 열 수 없어요. GitHub 저장소에 올린 뒤 https://h01020565237-a11y.github.io/game/index-qa.html 로 열어 주세요.';
    document.body.append(n);return;
  }
  const H=window.QAHost={launching:false,last:null,onShow:null,toast:null,onLive:null};
  const f=document.createElement('iframe');
  f.id='qaShell';f.src='v22-toon.html?host=1&v=20261208d'+(new URLSearchParams(location.search).get('ui')==='campus'?'&ui=campus':'');f.title='주엽공고';f.hidden=true;f.setAttribute('allow','autoplay');
  f.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;height:100dvh;border:0;z-index:2147483000;background:#0b1222';
  f.setAttribute('scrolling','no');
  document.body.append(f);
  /* 아이폰은 iframe 크기를 내용물에 맞춰 늘려 버림 → 실제 화면 크기를 px로 고정하고, 새 UI에 숫자로 알려 줌
     (새 UI가 세로 화면에서 90도 돌릴 때 이 값을 씀) */
  function fit(){
    const vv=window.visualViewport,W=Math.round(vv?vv.width:innerWidth),Hh=Math.round(vv?vv.height:innerHeight);
    f.style.width=W+'px';f.style.height=Hh+'px';
    try{const r=f.contentDocument&&f.contentDocument.documentElement;if(r){r.style.setProperty('--qaW',W+'px');r.style.setProperty('--qaH',Hh+'px')}}catch{}
  }
  fit();f.addEventListener('load',fit);addEventListener('resize',fit);addEventListener('orientationchange',()=>setTimeout(fit,300));
  if(window.visualViewport)visualViewport.addEventListener('resize',fit);
  setInterval(fit,1000); // 카카오톡 등 인앱 브라우저는 주소창이 접힐 때 resize가 늦게 올 때가 있음
  const st=document.createElement('style');st.textContent='#qaShell[hidden]{display:none!important}body.qaTheaterPlay #modePanel,body.qaTheaterPlay #lobby{visibility:hidden!important}';document.head.append(st);
  const copy=v=>v==null?v:JSON.parse(JSON.stringify(v));
  const vis=id=>{const e=$(id);return !!e&&!e.hidden&&e.getClientRects().length>0};

  /* ---------- 언제 새 UI를 보일지 ---------- */
  // 라이브 전용 화면(컷신·팝업)이 떠 있으면 새 UI를 숨겨서 그 화면이 보이게 함
  const OVERLAYS=['cutscene','eoScene','recruitTheater','fallenReplay','recruitSplash','recruitResult','nickPopup','saveTransfer','lootReveal','waveStartChoice','secretPanel','raidContrib','rankPanel','skinPanel','liveUpdatePanel','eoModal'];
  const overlay=()=>document.body.classList.contains('csOpen')||OVERLAYS.some(vis)||[...document.querySelectorAll('[id^="rewardBatch"],[id$="Loot"],.batch-loot')].some(e=>!e.hidden&&e.getClientRects().length);
  const menu=()=>{const t=$('title'),m=$('modePanel');return !!t&&t.hidden&&!!m&&(document.body.classList.contains('lobbyOpen')||!m.hidden)};
  let shown=false,launchAt=0;
  H.theaterPlaying=false;
  function sync(){
    if(H.launching&&!menu())H.launching=false,H.started=true; // 전투(또는 컷신)로 넘어감
    if(H.launching&&menu()&&!overlay()&&performance.now()-launchAt>1800&&!(typeof raidBusy!=='undefined'&&raidBusy)){
      H.launching=false;const why=($('lobbyErr')&&$('lobbyErr').textContent)||'전투를 시작하지 못했어요.';if(H.toast)H.toast(why);
    }
    // 컷신 다시 보기가 끝나면 라이브 극장 목록 대신 새 UI로
    if(H.theaterPlaying&&vis('recruitTheater')&&!document.body.classList.contains('csOpen')&&!vis('cutscene')&&!vis('fallenReplay')&&!vis('eoScene')){$('recruitTheater').hidden=true;window.recruitTheaterReplay=false;H.theaterPlaying=false;document.body.classList.remove('qaTheaterPlay')}
    const want=!H.launching&&menu()&&!overlay();
    if(want!==shown){shown=want;f.hidden=!want;
      if(want){try{H.onShow&&H.onShow(H.started?H.last:null)}catch(e){console.error(e)}H.started=false;try{f.contentWindow.focus()}catch{}}}
  }
  setInterval(sync,150);
  if(typeof openModePanel==='function'){const om=openModePanel;openModePanel=function(){H.launching=false;return om.apply(this,arguments)}}

  /* ---------- 전투 시작 ---------- */
  function leaveMenu(mode){
    H.launching=true;H.last=mode;launchAt=performance.now();f.hidden=true;shown=false;
    lobbyMode=mode;$('modePanel').hidden=true;document.body.classList.remove('modeOpen');
    if($('lobbyErr'))$('lobbyErr').textContent='';
    openLobby();
  }
  H.story=(id,who)=>{leaveMenu('single');startMission(id,who)};
  H.wave=(k,wave)=>{
    leaveMenu('wave');lobbySel=k;
    if(!canPlay(k)){$('lobbyErr').textContent=lockReason(k);return}
    const resume=seasonResumeWave(k);
    startEndless(k,wave>1&&resume>1?resume:1);
  };
  H.raid=k=>{leaveMenu('raid');lobbySel=k;try{renderLobbyInfo()}catch{}$('lobbyPlay').click()};
  H.resumeWave=k=>{try{return seasonResumeWave(k)}catch{return 1}};

  /* ---------- 상태 읽기 (복사본만 넘김) ---------- */
  H.live=()=>({recruited:copy(typeof singleSave!=='undefined'?singleSave.recruited:null),test:typeof ROSTER!=='undefined'&&!!ROSTER.testMode,
    season:typeof seasonData!=='undefined'&&seasonData?{gold:seasonData.gold,stones:seasonData.stones,mats:seasonData.mats,shards:seasonData.shards}:null});
  // 새 UI의 저장 읽기 함수(qaImportSnapshot)에 넣을 값: 라이브 메모리에 있는 최신 상태
  H.snapshot=()=>{
    const sd=typeof seasonData!=='undefined'?seasonData:null,ss=typeof singleSave!=='undefined'?singleSave:null;
    const s=sd?copy(sd):null;
    if(s){s.bag=Array.isArray(s.bag)?s.bag:[];s.equip=s.equip||{};s.best=s.best||{}}
    const recruited=ss?ss.recruited.slice():[];
    if(sd&&(sd.eodalClaimed===true))recruited.push('yungon');
    return {'battlelab.season2.gear.v1':s?JSON.stringify(s):null,'battlelab.single':ss?JSON.stringify({...copy(ss),recruited}):null,
      'battlelab.profile':typeof profile!=='undefined'&&profile?JSON.stringify({nickname:profile.nickname||null,registered:!!profile.registered}):null};
  };
  H.names=ids=>{const out={};for(const id of ids){const it=seasonFind(id);if(it)out[id]=seasonName(it)}return out};
  H.isRecruited=k=>!!isRecruited(k);

  /* ---------- 장비 (라이브 seasonEquip/seasonUnequip/seasonUpgrade/seasonDismantle/seasonCraft) ---------- */
  const money=()=>({gold:seasonData.gold,stones:seasonData.stones,mats:seasonData.mats,shards:seasonData.shards});
  H.gear={
    equip:(id,ch)=>{const it=seasonFind(id);if(!it)return {ok:false,msg:'장비를 찾을 수 없어요.'};
      if(!isRecruited(ch))return {ok:false,msg:'영입하지 않은 캐릭터예요.'};
      if(!gearCanEquip(it,ch))return {ok:false,msg:(DISPLAY_NAMES[it.weaponChar]||'다른 캐릭터')+' 전용 장비예요.'};
      const ok=seasonEquip(it,ch);return {ok,msg:ok?seasonName(it)+' 착용':'저장 실패 · 변경 취소'}},
    unequip:id=>{const it=seasonFind(id);const ok=!!it&&seasonUnequip(it);return {ok,msg:ok?seasonName(it)+' 해제':'해제 실패'}},
    upgrade:id=>{const it=seasonFind(id);if(!it)return {ok:false,msg:'장비를 찾을 수 없어요.'};
      const before=it.lv,r=seasonUpgrade(it);
      const msg={success:'강화 성공! +'+it.lv,fail:'강화 실패 · 단계 유지 (+'+it.lv+')',down:'강화 실패 · +'+it.lv+' 단계 하락',poor:'골드 또는 강화석이 부족해요.',max:'최대 강화 완료',savefail:'저장 실패 · 변경 취소'}[r]||r;
      return {ok:['success','fail','down'].includes(r),result:r,before,lv:it.lv,msg}},
    lock:id=>{const it=seasonFind(id);if(!it)return {ok:false,msg:'장비를 찾을 수 없어요.'};
      const t=gearCommit(()=>{it.locked=!it.locked;return it.locked});
      return {ok:t.ok,locked:t.value,msg:!t.ok?'저장 실패 · 변경 취소':t.value?'장비 잠금 완료':'잠금 해제'}},
    dismantle:ids=>{let n=0,stones=0,mats=0,fail=0;const b=money();
      for(const id of ids){const it=seasonFind(id);if(!it){fail++;continue}if(seasonDismantle(it))n++;else fail++}
      const a=money();stones=a.stones-b.stones;mats=a.mats-b.mats;
      return {ok:n>0,n,fail,stones,mats,msg:n?'분해 '+n+'개 · 강화석 +'+stones+' · 제작 재료 +'+mats+(fail?' · 실패 '+fail+'개':''):'분해할 수 없는 장비예요.'}},
    craft:slot=>{const it=seasonCraft(slot);return it?{ok:true,id:it.id,name:seasonName(it),owner:it.weaponChar||null}:{ok:false,msg:'재료가 부족하거나 저장에 실패했어요.'}}
  };

  /* ---------- 어달밤 (라이브 eoPurchase · eoClaim) ---------- */
  function diff(run){
    const b=money(),ids=new Set(seasonData.bag.map(x=>x.id)),orders=typeof eoCount==='function'?eoCount():0;
    const ret=run();
    const a=money(),items=seasonData.bag.filter(x=>!ids.has(x.id)).map(x=>({id:x.id,grade:x.grade,slot:x.slot,owner:x.weaponChar||null,name:seasonName(x)}));
    return {ret,gold:a.gold-b.gold,stones:a.stones-b.stones,mats:a.mats-b.mats,shards:a.shards-b.shards,items,orders:(typeof eoCount==='function'?eoCount():0)-orders};
  }
  H.eo={
    buy:i=>{if(ROSTER.testMode)return {ok:false,msg:'QA 모드에서는 주문이 저장되지 않아요.'};
      const m=EO_MENU[i];if(!m)return {ok:false,msg:'메뉴 오류'};
      if(seasonData.gold<m.price)return {ok:false,msg:'골드가 부족해요.'};
      if($('eoModal'))$('eoModal').hidden=true;
      const d=diff(()=>eoPurchase(i));if($('eoModal'))$('eoModal').hidden=true;
      if(d.orders!==1)return {ok:false,msg:'주문을 저장하지 못했어요.'};
      const k=d.items.length?d.items[0].grade+2:d.stones>0?1:0;
      return {ok:true,k,amount:k===0?d.gold+m.price:k===1?d.stones:0,item:d.items[0]||null}},
    claim:()=>{if(ROSTER.testMode)return {ok:false,msg:'QA 모드에서는 보상이 저장되지 않아요.'};
      if(eoClaimed())return {ok:false,msg:'이미 받은 보상이에요.'};if(eoCount()<30)return {ok:false,msg:'단골 도장 30개가 필요해요.'};
      if($('eoModal'))$('eoModal').hidden=true;eoClaim();return {ok:eoClaimed(),msg:eoClaimed()?'윤곤 영입 완료':'저장 실패'}}
  };

  /* ---------- 일일 미션 · 이벤트 · 업적 (라이브 mission-live 패널의 버튼을 그대로 누름) ---------- */
  const hub=()=>$('missionHubLive');
  function hubOpen(tab){const old=$('modeAchv');if(!old||!hub())return false;old.onclick();if(tab==='daily'){const b=hub().querySelector('[data-act="daily"]');if(b)b.click()}return true}
  function hubClose(){if(hub())hub().hidden=true}
  H.mission={
    state:()=>{hubOpen();hubClose(); // 라이브 login()·날짜 초기화가 먼저 돌게 함
      const m=copy(seasonData.missionLiveV1||{});
      let ach=[];try{achvRefreshDone();ach=ACHIEVEMENTS.map(a=>({id:a.id,name:a.name,desc:a.desc,goal:a.goal,progress:Math.min(a.goal,achvProgress(a)),done:!!achvSave.done[a.id],claimed:!!achvSave.claimed[a.id]}))}catch(e){}
      let read=[];try{read=JSON.parse(localStorage.getItem('battlelab.notice.read.v1')||'[]')}catch{}
      return {m,ach,skin:!!(skinSave.owned.octo||[]).includes('street'),read,test:!!ROSTER.testMode}},
    act:(act,tab)=>{if(ROSTER.testMode)return {ok:false,msg:'QA 모드에서는 진행도 및 보상이 저장되지 않아요.'};
      hubOpen(tab);
      const ev=act.startsWith('a:')?'street':act==='raid'?'raid-weapon-v1':null; // 이벤트 목록에서 해당 이벤트를 먼저 고름
      if(ev){const e=hub().querySelector('[data-act="e:'+ev+'"]');if(e)e.click()}
      const b=hub().querySelector('[data-act="'+act+'"]');
      if(!b||b.disabled){hubClose();return {ok:false,msg:'받을 수 있는 보상이 없어요.'}}
      const d=diff(()=>b.click());const msg=(hub().querySelector('footer')||{}).textContent||'';hubClose();
      const skin=!!(skinSave.owned.octo||[]).includes('street');
      return {ok:!/실패|없습니다/.test(msg),msg,gold:d.gold,stones:d.stones,mats:d.mats,shards:d.shards,items:d.items,skin}},
    read:id=>{try{const r=JSON.parse(localStorage.getItem('battlelab.notice.read.v1')||'[]');if(!r.includes(id))r.push(id);localStorage.setItem('battlelab.notice.read.v1',JSON.stringify(r))}catch{}}
  };

  /* ---------- 랭킹 · 레이드 기여도 · 보상 (라이브 서버 함수) ---------- */
  const row=r=>({name:r.nickname||r.name||'플레이어',character:DISPLAY_NAMES[r.character]||r.character||'',wave:r.wave,kills:r.kills,damage:r.damage,rank:r.rank,mine:typeof isMyRow==='function'?!!isMyRow(r):false});
  H.rank={
    me:()=>({nickname:profile?.nickname||null,registered:!!profile?.registered}),
    wave:async tab=>{ // tab: period | all | rewards
      if(tab==='all'){const rows=await fetchRanking('all',false);return {rows:rows.map(row)}}
      const v=await fetchWavePeriod();wavePeriodState=v;wavePeriodError='';
      if(tab==='period')return {rows:v.ranking.map(normRow).map(row),period:v.period};
      return {rewards:v.rewards.filter(wavePeriodRewardValid).map(r=>({id:r.id,rank:r.rank,period:r.period,state:r.claimState,can:rewardCanClaim(r)}))};
    },
    raid:async()=>{let v;if(profile?.nickname){if(raidPending())await raidFlushPending();v=raidPending()?raidOnlineState:await raidRefresh()}else v=(await rankGet({action:'raid_board',_t:Date.now()})).state;
      if(!v)throw new Error('레이드 정보를 불러오지 못했어요.');raidBoardData=v;
      const rewards=raidAllRewards(v).map(r=>({id:r.id,day:r.day,rank:r.rank,gold:r.gold,shards:r.shards,stones:r.stones,boss:r.boss,state:r.claimState,can:rewardCanClaim(r),
        label:r.id==='recruit:jiyoung'?'지영 캐릭터 영입':r.id.startsWith('kill:')?'토벌 성공 보상':r.id.startsWith('daily:admin:')?'관리자 지급 보상':'기여도 '+r.rank+'위'}));
      return {today:(v.contributors||[]).map(row),yesterday:(v.previousContributors||[]).map(row),rewards,day:v.day,previousDay:v.previousDay,
        remainingHP:v.remainingHP,maxHP:typeof RAID_MAX!=='undefined'?RAID_MAX:null,attempts:v.attempts,limit:typeof RAID_LIMIT!=='undefined'?RAID_LIMIT:3,myDamage:v.myDamage||0}},
    claimWave:async id=>{const r=(wavePeriodState?.rewards||[]).find(x=>x.id===id);if(!r)return {ok:false,msg:'보상을 찾을 수 없어요.'};
      const d0=money();const msg=await rewardTake(r);return {ok:!!msg,msg:msg||'수령할 수 없어요.'}},
    claimRaid:async id=>{const v=raidBoardData||raidOnlineState;if(!v)return {ok:false,msg:'레이드 정보를 먼저 불러와 주세요.'};
      const ok=await raidCreditDaily(v,id);return {ok:!!ok,msg:ok?(raidDailyNotice||'보상 수령 완료'):'수령할 수 없어요.'}},
    raidMenu:()=>{const v=typeof raidOnlineState!=='undefined'?raidOnlineState:null;return v?{left:Math.max(0,(RAID_LIMIT||3)-(v.attempts||0)),limit:RAID_LIMIT||3,hp:v.remainingHP,max:RAID_MAX,my:v.myDamage||0}:null},
    raidRefresh:async()=>{try{if(!profile?.nickname)return null;await raidRefresh();return H.rank.raidMenu()}catch{return null}}
  };

  /* ---------- 설정 · 계정 · QA 모드 ---------- */
  H.audio={get:()=>copy(audio.settings),set:(k,v)=>setAudio(k,v),test:()=>{try{sfx('ui_click')}catch{}}};
  H.nick=()=>{openNick(profile?.nickname?'rename':'register')};
  H.transfer=()=>{const b=document.querySelector('[data-save-transfer]');if(b)b.click()};
  H.qa={on:()=>!!ROSTER.testMode,set:on=>{if(!!ROSTER.testMode!==!!on){setQaUnlock(!!on);try{refreshQaUi()}catch{}}return !!ROSTER.testMode}};

  /* ---------- 컷신 다시 보기 (라이브 영입 스토리 극장과 같은 목록·같은 재생) ---------- */
  H.theater={
    list:()=>{const all=[],keys=new Set();const add=(key,id,title)=>{if(!key||keys.has(key))return;keys.add(key);all.push({key,id,title})};
      for(const ms of SINGLE_MISSIONS){const s=RECRUIT_STORIES[ms.id]||CUTSCENES[ms.id];if(s)add(ms.reward,ms.id,s.title)}
      for(const [id,s] of Object.entries(RECRUIT_STORIES)){if(s.reward&&s.reward!=='jiyoung')add(s.reward,id,s.title)}
      add('fallen_support',null,'친구를 버린 자');add('yungon',null,'답답해서 내가 뛴다!!');
      if(typeof JY_RECRUIT_ID!=='undefined'&&RECRUIT_STORIES[JY_RECRUIT_ID])add('jiyoung',JY_RECRUIT_ID,RECRUIT_STORIES[JY_RECRUIT_ID].title);
      return all.map(e=>({...e,name:DISPLAY_NAMES[e.key]||e.key,face:lobbyArt[e.key]?.face?.src||null,owned:singleSave.recruited.includes(e.key)||(e.key==='yungon'&&eoClaimed())}))}, // 라이브 극장과 같이 실제 영입한 캐릭터만
    play:key=>{const open=$('theaterOpen');if(!open)return false;open.onclick();
      const name=DISPLAY_NAMES[key]||key;const row=[...document.querySelectorAll('#rtRows .rt-row')].find(r=>r.querySelector('b')?.textContent===name);
      const b=row&&row.querySelector('button');if(!b){$('recruitTheater').hidden=true;return false}
      H.theaterPlaying=true;document.body.classList.add('qaTheaterPlay');f.hidden=true;shown=false;b.click();return true}
  };

  /* ---------- 스킨 (라이브 SKINS · equipSkin) ---------- */
  H.skin={
    list:k=>Object.entries(SKINS[k]||{}).map(([id,d])=>({id,name:d.name||id,desc:d.desc||'',face:d.face||d.icon||null,owned:skinOwned(k,id),equipped:skinIdOf(k)===id,isDefault:!!d.default})),
    equip:(k,id)=>({ok:equipSkin(k,id)})
  };

  /* ---------- 스킬 아이콘 (라이브 SKILL_ICON_SRC, 읽기만) ---------- */
  H.skillIcon=(k,slot)=>{try{const v=SKILL_ICON_SRC[k];return v&&typeof v==='object'&&typeof v[slot]==='string'?v[slot]:null}catch{return null}};
})();
