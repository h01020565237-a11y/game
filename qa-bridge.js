/* 통합 QA 빌드 (새 UI 쪽): 라이브 qa/index-qa.html 안에서 열렸을 때만 동작. 단독으로 열면 아무 것도 바꾸지 않음.
   - 화면은 새 UI 그대로. 버튼을 누르면 라이브 함수(QAHost)가 실제 처리(저장·서버·보상)하고, 새 UI는 결과만 다시 읽어 그림
   - 새 UI 자체의 시연용 지급(qaRewardGrant 등)은 통합 빌드에서 전부 꺼서 중복 지급이 생기지 않게 함 */
(function(){
  let H=null;try{H=window.parent!==window&&window.parent.QAHost}catch{}
  if(!H)return;
  document.documentElement.classList.add('qaHosted');
  { // 통합 빌드는 확정 디자인(남색+금테 RPG) 하나로 고정, 시안 전환 버튼 숨김
    const c=document.documentElement.classList;c.remove('pastel');c.add('toon','lobby','rpg');
    const t=document.getElementById('qaToonToggle');if(t)t.remove();
  }
  { /* 화면 맞춤: 작은 폰 화면에서는 새 UI를 최소 설계 크기(860×430)로 그린 뒤 화면에 맞게 통째로 줄임
       (버튼·글자가 화면에 비해 너무 커서 줄바꿈·겹침으로 깨지는 것 방지. 라이브도 폰에서 글자를 8~14px로 줄여 씀). 큰 화면은 그대로(배율 1)
       세로로 든 폰은 90도 돌림. 크기는 바깥(라이브)이 잰 실제 화면 크기(--qaW·--qaH)를 씀 → 아이폰 iframe 크기 버그 방지 */
    const MIN_W=860,MIN_H=430,root=document.documentElement;
    const portrait=()=>matchMedia('(pointer:coarse) and (orientation:portrait)').matches;
    function scaleFit(){
      const px=v=>parseFloat(root.style.getPropertyValue(v))||0;
      const W0=px('--qaW')||innerWidth,H0=px('--qaH')||innerHeight;
      const W=portrait()?H0:W0,Hh=portrait()?W0:H0; // 돌린 뒤 기준 가로·세로
      const k=Math.min(1,W/MIN_W,Hh/MIN_H);
      const set=(n,v)=>{if(root.style.getPropertyValue(n)!==v)root.style.setProperty(n,v)}; // 같은 값이면 안 씀 (감시 무한 반복 방지)
      set('--qaS',String(k));set('--qaLW',(W/k)+'px');set('--qaLH',(Hh/k)+'px');
    }
    scaleFit();addEventListener('resize',scaleFit);
    new MutationObserver(scaleFit).observe(root,{attributes:true,attributeFilter:['style']});
    const s=document.createElement('style');
    s.textContent='html,body{overflow:hidden!important;max-width:100%;max-height:100%}'+
      '#app{position:absolute!important;top:0!important;left:0!important;margin:0!important;transform-origin:top left!important;width:var(--qaLW,100vw)!important;height:var(--qaLH,100vh)!important;max-width:none!important;max-height:none!important;transform:scale(var(--qaS,1))!important}'+
      // 로비 그림(1100×619)과 버튼 위치가 어긋나지 않게: 로비 칸을 그림 비율 그대로 가운데에 (넓은 폰에서 버튼이 그림 밖으로 밀리던 문제)
      '#lobby{width:min(100cqw,calc(100cqh * 1100 / 619))!important;height:min(100cqh,calc(100cqw * 619 / 1100))!important;margin:auto!important;align-self:center;justify-self:center}'+
      '#lobby>img{object-fit:fill!important;width:100%!important;height:100%!important}'+
      '@media(pointer:coarse) and (orientation:portrait){#app{transform:rotate(90deg) scale(var(--qaS,1)) translateY(-100%)!important}'+
      // 팝업·설정 창도 화면과 같이 90도 돌림 (화면 가운데 기준) + 같은 배율
      'html.qaHosted body dialog#modal[open]{transform:translate(-50%,-50%) rotate(90deg) scale(var(--qaS,1))!important}'+
      'html.qaHosted body #qaSetPop{top:50%!important;left:50%!important;transform:translate(-50%,-50%) rotate(90deg) scale(var(--qaS,1))!important;transform-origin:center!important;max-height:calc(var(--qaLW,100vw) - 24px)!important}'+
      '#qaSetPop::before,#qaSetPop::after{display:none}'+
      '#qaToast{transform:translate(-50%,-50%) rotate(90deg)!important;top:50%!important;left:50%!important;bottom:auto!important}}';
    document.head.append(s);
    /* 세로로 든 폰: 화면을 90도 돌려 그리므로 손가락 방향과 목록 스크롤 방향이 어긋남 → 직접 끌어서 스크롤 (라이브 이벤트 목록과 같은 방식)
       돌린 화면 기준: 손가락을 오른쪽으로 밀면 목록이 아래로 내려감 */
    const ts=document.createElement('style');
    ts.textContent='@media(pointer:coarse) and (orientation:portrait){#app,#app *,dialog,dialog *,#qaSetPop,#qaSetPop *{touch-action:none}}';
    document.head.append(ts);
    const canScroll=(n,ax)=>{const cs=getComputedStyle(n),o=ax==='y'?cs.overflowY:cs.overflowX;return /(auto|scroll)/.test(o)&&(ax==='y'?n.scrollHeight>n.clientHeight+1:n.scrollWidth>n.clientWidth+1)};
    let drag=null,blockClick=0;
    document.addEventListener('pointerdown',e=>{
      drag=null;if(!portrait()||!e.isPrimary||e.target.closest('input,textarea,select'))return;
      let y=null,x=null;for(let n=e.target;n&&n.nodeType===1&&n!==document.body;n=n.parentElement){if(!y&&canScroll(n,'y'))y=n;if(!x&&canScroll(n,'x'))x=n;if(y&&x)break}
      if(!y&&!x)return;
      drag={id:e.pointerId,x0:e.clientX,y0:e.clientY,y,x,top:y?y.scrollTop:0,left:x?x.scrollLeft:0,moved:false,k:parseFloat(root.style.getPropertyValue('--qaS'))||1};
    },true);
    document.addEventListener('pointermove',e=>{
      const d=drag;if(!d||d.id!==e.pointerId)return;
      const dx=e.clientX-d.x0,dy=e.clientY-d.y0;
      if(!d.moved){if(Math.hypot(dx,dy)<6)return;d.moved=true}
      if(d.y)d.y.scrollTop=d.top+dx/d.k;   // 화면 기준 가로 끌기 = 돌린 화면의 세로 스크롤
      if(d.x)d.x.scrollLeft=d.left-dy/d.k; // 화면 기준 세로 끌기 = 돌린 화면의 가로 스크롤
      if(e.cancelable)e.preventDefault();
    },{capture:true,passive:false});
    const end=e=>{const d=drag;if(!d||d.id!==e.pointerId)return;drag=null;if(d.moved)blockClick=performance.now()+350};
    document.addEventListener('pointerup',end,true);document.addEventListener('pointercancel',end,true);
    document.addEventListener('click',e=>{if(performance.now()<blockClick){e.preventDefault();e.stopImmediatePropagation()}},true);
  }
  const $id=id=>document.getElementById(id);
  const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
  const liveKey=k=>typeof qaKey==='function'?qaKey(k):k;
  window.QA_LIVE=H; // qa-missions.js · qa-settings.js · qa-gear.js 가 통합 모드인지 확인할 때 씀

  /* ---------- 저장 다시 읽기: 라이브 메모리의 최신 상태 → 새 UI ---------- */
  function reload(){
    try{
      const snap=H.snapshot(),orig=qaReadKey;
      qaReadKey=k=>{try{return JSON.parse(snap[k]||'null')}catch{return null}};
      try{qaImportSnapshot()}finally{qaReadKey=orig}
      if(H.qa.on()){qaRecruit=null;qaSnapshotMessage='라이브 QA 모드 · 진행 저장 안 됨'}
      else qaSnapshotMessage='라이브 저장 데이터 연결됨';
      if(qaProfileName==='—'||!qaProfileName){const me=H.rank.me();qaProfileName=me.nickname||'—'}
    }catch(e){console.error('[bridge] reload',e)}
  }
  window.QA_RELOAD=reload;
  reload();

  /* ---------- 시연용 지급 끄기 (라이브가 이미 지급함) ---------- */
  qaRewardGrant=function(){};

  /* ---------- 전투 시작 ---------- */
  window.QA_LAUNCH_STORY=(id,who)=>H.story(id,liveKey(who));
  const btn=$id('start'),origStart=btn.onclick;
  btn.onclick=function(){
    if(typeof preparing!=='undefined'&&preparing&&typeof managing!=='undefined'&&!managing){
      const k=liveKey(roster[chosen][1]);
      if(selected===1){const s=$id('prepOptions').querySelector('select');return H.wave(k,Number(s&&s.value)||1)}
      if(selected===2)return H.raid(k);
      if(selected===0&&window.QA_STORY_M){
        const s=$id('prepOptions').querySelector('select'),m=window.QA_STORY_M[Number(s&&s.value)||0];
        if(m){const who=m.players.includes(roster[chosen][1])?roster[chosen][1]:m.players[0];return H.story(m.id,liveKey(who))}
      }
    }
    return origStart.apply(this,arguments);
  };
  if(typeof setPrep==='function'){
    const op=setPrep;
    setPrep=function(on){
      const r=op.apply(this,arguments);
      if(on&&selected===1){const s=$id('prepOptions').querySelector('select');
        if(s){const resume=H.resumeWave(liveKey(roster[chosen][1]));s.replaceChildren(new Option('W1 처음부터','1'));if(resume>1)s.add(new Option('W'+resume+' 빠른 시작',String(resume)))}}
      return r;
    };
  }
  H.toast=msg=>open('전투 시작 불가',msg);

  /* ---------- 다시 보일 때: 최신 상태로 지금 화면 다시 그림 ---------- */
  H.onShow=last=>{
    reload();
    if(last==='single'){showStory();return}
    if(last==='wave'||last==='raid'){
      showHome();goModes();selected=last==='raid'?2:1;render();
      $id('app').classList.add('challengeOnly');document.querySelector('header h1').textContent='도전';return;
    }
    repaint();
  };
  function repaint(){
    try{
      if(typeof gearing!=='undefined'&&gearing){paintGear();return}
      const sp=typeof subPage!=='undefined'?subPage:'';
      if(sp==='shop')showShop();else if(sp==='event')showEvent();else if(sp==='quest')showQuest();else if(sp==='story')showStory();
      else if(sp==='profile')showProfile();else if(sp==='rank')showRank();
      else if(typeof preparing!=='undefined'&&preparing)setPrep(true);
      else if(!sp)render();
    }catch(e){console.error('[bridge] repaint',e)}
  }
  window.QA_REPAINT=repaint;

  /* ---------- 장비: 라이브 장비 함수로 ---------- */
  let gearMsg='';
  const allItems=()=>{const m=new Map();for(const list of Object.values(qaGearBags))for(const it of list||[])if(it&&it.id)m.set(it.id,it);return [...m.values()]};
  function selectById(id){ // 다시 읽은 뒤 같은 장비를 계속 선택
    if(!id){gearPick=-1;return}
    for(const s of [gearSlotIndex,0,1,2,3]){const i=gearChoices(s).findIndex(x=>x&&x.id===id);if(i>=0){gearSlotIndex=s;gearPick=i;return}}
    gearPick=-1;
  }
  function after(r,keepId){gearMsg=r.msg||'';reload();selectById(keepId);paintGear()}
  const picked=()=>{const it=gearChoices(gearSlotIndex)[gearPick];return it&&!it.removed?it:null};
  function liveEquip(){const it=picked();if(!it)return;
    const on=gearState()[gearSlotIndex]===gearPick;
    after(on?H.gear.unequip(it.id):H.gear.equip(it.id,liveKey(roster[chosen][1])),it.id)}
  function liveUpgrade(){const it=picked();if(!it)return;after(H.gear.upgrade(it.id),it.id)}
  function liveLock(){const it=picked();if(!it)return;after(H.gear.lock(it.id),it.id)}
  function liveDismantle(){const it=picked();if(!it)return;
    const stones=1+it.grade+Math.floor(it.lv/2),mats=1+it.grade;
    const wrap=el('div'),p=el('p',null,it.name+' +'+it.lv+' 분해 · 강화석 '+stones+' / 제작 재료 '+mats+' 획득'),b=el('button','gold','분해 확인');
    b.onclick=()=>{if(b.disabled)return;b.disabled=true;$id('modal').close();after(H.gear.dismantle([it.id]),null)};
    wrap.append(p,b);open('장비 분해',wrap)}
  window.QA_GEAR_LIVE={
    breakMany:ids=>{const r=H.gear.dismantle(ids);after(r,null);return r},
    craft:slot=>{const r=H.gear.craft(slot);gearMsg=r.ok?'제작 완료 · '+r.name:r.msg;reload();paintGear();
      return r.ok?allItems().find(x=>x.id===r.id)||null:null}
  };
  if(typeof paintGear==='function'){
    const pg=paintGear;
    paintGear=function(){
      const r=pg.apply(this,arguments);
      try{
        $id('gearEquip').onclick=liveEquip;
        if($id('qaGearUpgrade'))$id('qaGearUpgrade').onclick=liveUpgrade;
        if($id('qaGearLock'))$id('qaGearLock').onclick=liveLock;
        if($id('qaGearDismantle'))$id('qaGearDismantle').onclick=liveDismantle;
        const gc=$id('gearChar');if(gc)gc.textContent=gc.textContent.replace(' · QA 시연','');
        $id('gearNotice').textContent=gearMsg||'라이브 저장 데이터와 연결됨 · 변경 즉시 저장';
        const note=document.querySelector('.qaCraftNote');if(note)note.textContent='전용이 나오면 그 캐릭터 보관함으로 들어갑니다. 결과는 바로 저장됩니다.';
      }catch(e){console.error(e)}
      return r};
  }
  if(typeof openGear==='function'){const og=openGear;openGear=function(){gearMsg='';reload();return og.apply(this,arguments)}}

  /* ---------- 어달밤: 라이브 eoPurchase · eoClaim ---------- */
  let forced=null,forcedItem=null;
  const qmr=qaMenuReward;qaMenuReward=function(){if(forced){const r=forced;forced=null;return r}return qmr.apply(this,arguments)};
  const qdi=qaDrawItem;qaDrawItem=function(){if(forcedItem){const r=forcedItem;forcedItem=null;return r}return qdi.apply(this,arguments)};
  const findItem=id=>allItems().find(x=>x.id===id)||null;
  const reel=rewardReel;
  rewardReel=function(m){
    if(m.preview||typeof rolling!=='undefined'&&rolling)return reel.apply(this,arguments);
    if(!m.weights){ // 이벤트 '레이드 무기 확정권' → 라이브 이벤트 최종 보상
      const r=H.mission.act('raid');if(!r.ok){open('레이드 무기 획득 대작전',r.msg||'받을 수 없어요.');reload();return}
      reload();forcedItem=r.items[0]?findItem(r.items[0].id):null;
      if(!forcedItem){open('레이드 무기 획득 대작전','보상이 지급되었습니다. 장비 관리에서 확인하세요.');return}
      return reel.apply(this,arguments);
    }
    const i=eoMenus.indexOf(m),r=H.eo.buy(i);
    if(!r.ok){open('어달밤',r.msg);reload();showShop();return}
    reload();
    forced=r.k<2?{name:rewardNames[r.k],amount:r.amount,symbol:rewardIcons[r.k],color:rewardColors[r.k]}:{item:findItem(r.item&&r.item.id)||{name:r.item?r.item.name:'장비',grade:r.k-2,owner:null,kind:'공용',icon:-1,emoji:'◇'}};
    qaGearGold+=m.price;eoCount--; // 원래 함수가 다시 빼므로 미리 되돌려 둠(표시용)
    const out=reel.apply(this,arguments);
    reload();return out;
  };
  if(typeof showShop==='function'){
    const ss=showShop;
    showShop=function(){
      const r=ss.apply(this,arguments);
      const p=$id('subPage');
      const g=p&&p.querySelector('.shopMenu strong');if(g)g.textContent='보유 골드 '+qaGearGold.toLocaleString()+'G';
      const claim=p&&[...p.querySelectorAll('.shopFooter button')].find(b=>/보상받기|수령 완료/.test(b.textContent));
      if(claim){claim.disabled=eoClaimed||eoCount<30;claim.onclick=()=>{if(claim.disabled)return;claim.disabled=true;const x=H.eo.claim();if(!x.ok){open('단골 특별 보상',x.msg);reload();showShop()}}}
      return r};
  }

  /* ---------- 스토리 다시보기: 라이브 영입 스토리 극장 (컷신·음성 그대로) ---------- */
  showTheaterPopup=function(){
    const list=H.theater.list(),wrap=el('div','theaterPopup qaTheater');
    const owned=list.filter(e=>e.owned);
    if(!owned.length)wrap.append(el('p','emptyState','캐릭터를 영입하면 스토리를 다시 볼 수 있어요.'));
    for(const e of owned){
      const b=el('button','qaTheaterRow');b.type='button';
      if(e.face){const im=el('img');im.alt='';im.src=e.face;b.append(im)}
      const t=el('span');t.append(el('b',null,e.name),el('small',null,e.title));b.append(t,el('i',null,'▶'));
      b.onclick=()=>{$id('modal').close();if(!H.theater.play(e.key))open('스토리 다시보기','재생할 수 없어요.')};
      wrap.append(b);
    }
    const locked=list.length-owned.length;if(locked)wrap.append(el('small','qaTheaterNote','아직 영입하지 않은 이야기 '+locked+'개'));
    open('스토리 다시보기',wrap);$id('modal').classList.add('qaWide');
  };

  /* ---------- 캐릭터 화면: 스킨 (라이브 SKINS · equipSkin) ---------- */
  function showSkins(){
    const k=liveKey(roster[chosen][1]),list=H.skin.list(k),wrap=el('div','qaSkins');
    if(!list.length)wrap.append(el('p','emptyState',roster[chosen][0]+'은(는) 아직 스킨이 없어요.'));
    for(const s of list){
      const b=el('button','qaSkinRow'+(s.equipped?' on':''));b.type='button';b.disabled=!s.owned;
      if(s.face){const im=el('img');im.alt='';im.src=s.face;b.append(im)}
      const t=el('span');t.append(el('b',null,s.name),el('small',null,s.equipped?'착용 중':s.owned?(s.desc||'보유'):'미보유 · 이벤트에서 획득'));b.append(t);
      b.onclick=()=>{if(!s.owned||s.equipped)return;H.skin.equip(k,s.id);showSkins()};wrap.append(b);
    }
    open('스킨 · '+roster[chosen][0],wrap);
  }
  window.QA_SHOW_SKINS=showSkins;
  /* 스킬 칸: 새 UI에 그림이 없는 스킬(동기 전부 · 재한 E 등)은 라이브 전투 화면과 같은 아이콘으로 채움 */
  {
    const list=$id('skillList'),SLOT={Q:'q',E:'e',R:'r',P:'passive'};
    const fill=()=>{if(!list||!H.skillIcon)return;let k;try{k=liveKey(roster[chosen][1])}catch{return}
      for(const sq of list.querySelectorAll('.skillSquare')){
        const g=sq.querySelector('.skillGlyph'),slot=SLOT[(sq.querySelector('b')||{}).textContent];
        if(!g||!slot||g.querySelector('img')||g.dataset.qaIcon===k+slot)continue;g.dataset.qaIcon=k+slot;
        // 라이브에도 그림이 없는 칸(경찬 패시브 등)은 라이브의 기호 아이콘과 같은 모양(원 + 기호)으로
        const sym=(g.textContent||'').trim()||'◆';
        const src=H.skillIcon(k,slot)||'data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><defs><radialGradient id="g"><stop stop-color="#9a7a3e"/><stop offset="1" stop-color="#18234a"/></radialGradient></defs><circle cx="48" cy="48" r="45" fill="url(#g)" stroke="#d6edff" stroke-width="3"/><text x="48" y="64" font-size="46" text-anchor="middle" fill="white">'+sym.replace(/[<&]/g,'')+'</text></svg>');
        const im=document.createElement('img');im.alt='';im.onload=()=>{if(!g.querySelector('img'))g.replaceChildren(im)};im.src=src;
      }};
    if(list){new MutationObserver(fill).observe(list,{childList:true});fill()}
  }
  if(typeof goChars==='function'){
    const gc=goChars;
    goChars=function(){
      const r=gc.apply(this,arguments);
      const head=document.querySelector('#prep .prepGear h3')||document.querySelector('#prep h3');
      if(head&&!$id('qaSkinBtn')){const b=el('button','qaSkinBtn','스킨');b.id='qaSkinBtn';b.type='button';b.onclick=showSkins;head.after(b)}
      return r};
  }

  /* ---------- 이벤트 · 퀘스트(일일 미션 · 업적) · 공지: 라이브 mission-live 그대로 ----------
     로비 왼쪽 위: 내 정보(그림) · 이벤트(그림) · 퀘스트 · 공지사항 (퀘스트·공지는 로비 그림의 아이콘 틀을 잘라 같은 모양으로 그림)
     출석 체크 탭은 없앰 → 일일 미션 '게임 접속하기'가 같은 기록(라이브와 같음) */
  const DAILY=[['login','게임 접속하기',1,'gold',200],['kill','적 100마리 처치',100,'gold',300],['waveRun','웨이브 모드 완료',1,'stones',5],['raid','월드 레이드 참여',1,'gold',300],['skill','스킬 20회 사용',20,'mats',5]];
  const EV_GOALS=[['login','출석하기',1],['raid','월드 레이드 참여',3],['wave','누적 웨이브 클리어',15]];
  const NOTICES=[{id:'20261203-missions',title:'일일 미션 및 이벤트 추가',type:'업데이트',date:'2026.12.03',body:'일일 미션 및 이벤트가 추가되었습니다.\n일일 미션을 완료하고 보상을 받아 보세요. 레이드 무기 획득 대작전과 스트릿 상훈 스킨 획득 이벤트를 진행할 수 있습니다.\n기존 상훈 업적 진행도와 수령 기록은 그대로 유지됩니다.'}];
  const CUR={gold:['골드','cur-gold.png'],stones:['강화석','cur-stone.png'],mats:['제작 재료','cur-material.png'],shards:['지찬의 냄새나는 양말','cur-sock.png']};
  let MS=null; // 마지막으로 읽은 라이브 미션 상태
  const ms=()=>(MS=H.mission.state());
  const dailyOf=m=>{const d=m.daily||{};return {c:d.counts||{},cl:d.claimed||{}}};
  const canD=(m,k)=>{const {c,cl}=dailyOf(m);if(k==='all')return !cl.all&&DAILY.every(([x,,g])=>(c[x]||0)>=g);const d=DAILY.find(x=>x[0]===k);return !cl[k]&&(c[k]||0)>=d[2]};
  const evDone=m=>!!(m.claimed||{})['raid-weapon-v1'];
  const evReady=m=>!evDone(m)&&EV_GOALS.every(([k,,g])=>((m.progress||{})[k]||0)>=g);
  const achCan=a=>a.done&&!a.claimed;
  const unread=s=>NOTICES.some(n=>!s.read.includes(n.id));
  const dailyCan=m=>DAILY.some(d=>canD(m,d[0]))||canD(m,'all');
  const dots=()=>{try{const s=MS||ms();return {event:evReady(s.m),quest:dailyCan(s.m)||s.ach.some(achCan),notice:unread(s)}}catch{return {}}};
  window.QA_CLAIMABLE=()=>false; // 예전 이벤트 버튼 빨간 점은 안 씀 (로비 그림에 점이 그려져 있어 2개로 보이던 문제) → 아래 로비 아이콘이 따로 표시
  function chip(kind,n){const c=el('div','prize');
    if(CUR[kind]){const im=el('img');im.alt='';im.src='qa-assets/'+CUR[kind][1];c.append(im);c.title=CUR[kind][0]}
    else c.append(el('i',null,kind==='box'?'🎁':kind==='weapon'?'⚔':'🧰'));
    c.append(el('b',null,'×'+n));return c}
  function goal(label,n,max,prize,btn,sub){ // 라이브와 같은 줄: [이름 · 막대 · 숫자] [보상] [받기]
    const v=Math.min(n,max),r=el('div','qaGoalL'+(prize?'':' noPrize')+(v>=max?' full':''));
    const t=el('div','task');t.append(el('b',null,label));if(sub)t.append(el('small','sub',sub));
    const bar=el('div','bar'),i=el('i');i.style.width=Math.min(100,v/max*100)+'%';bar.append(i);
    t.append(bar,el('small','num',v.toLocaleString()+' / '+max.toLocaleString()));r.append(t);
    if(prize)r.append(prize,btn||el('span'));return r}
  function gotLines(r){const L=[];
    for(const k of ['gold','stones','mats','shards'])if(r[k]>0)L.push(CUR[k][0]+' +'+r[k].toLocaleString());
    for(const it of r.items||[])L.push('장비 · '+it.name);
    if(r.skin&&!MS?.skin)L.push('스트릿 상훈 스킨 해금!');
    return L}
  function claim(act,tab,again){ // 라이브 버튼을 그대로 누름 → 결과만 보여 줌. 한 번 누르면 버튼 잠금
    const r=H.mission.act(act,tab),L=gotLines(r);reload();again();
    const box=el('div','qaGot');
    if(!L.length)box.append(el('p',null,r.msg||(r.ok?'수령 완료':'받을 수 있는 보상이 없어요.')));for(const l of L)box.append(el('p',null,l));
    box.append(el('small',null,'라이브 저장 데이터에 바로 지급되었습니다.'));open(r.ok?'보상 획득':'보상 받기',box);
  }
  const cbtn=(done,ok,fn)=>{const b=el('button',ok?'gold':'',done?'수령 완료':'받기');b.type='button';b.disabled=done||!ok;b.onclick=()=>{if(b.disabled)return;b.disabled=true;fn()};return b};
  function notices(id){
    const n=NOTICES.find(x=>x.id===id),wrap=el('div','qaNotice');
    if(n){H.mission.read(n.id);if(MS&&!MS.read.includes(n.id))MS.read.push(n.id);markLobby();
      const back=el('button',null,'〈 목록');back.type='button';back.onclick=()=>notices();
      wrap.append(back,el('h3',null,n.title),el('small',null,n.type+' · '+n.date));for(const t of n.body.split('\n'))wrap.append(el('p',null,t));
    }else for(const x of NOTICES){const b=el('button','qaNoticeRow');b.type='button';const t=el('b',null,x.title);if(!(MS||ms()).read.includes(x.id))t.append(el('em',null,'N'));
      b.append(el('small',null,x.type+' · '+x.date),t);b.onclick=()=>notices(x.id);wrap.append(b)}
    open('공지사항',wrap);
  }
  function tabsOf(list,cur,go,dot){const tabs=el('div','eventTabs');
    for(const [k,l] of list){const b=el('button',null,l);b.setAttribute('aria-pressed',String(cur===k));if(dot&&dot(k))b.classList.add('qaDot');b.onclick=()=>go(k);tabs.append(b)}
    return tabs}
  /* 이벤트: 진행 중 이벤트 · 종료된 이벤트 */
  showEvent=function(){
    const s=ms(),m=s.m;
    if(!['active','ended'].includes(eventTab))eventTab='active';
    const p=showSub('event','이벤트');p.classList.add('eventLayout');
    const tabs=tabsOf([['active','진행 중 이벤트'],['ended','종료된 이벤트']],eventTab,k=>{eventTab=k;showEvent()},k=>k==='active'&&evReady(m));
    const body=el('div','eventBody qaList');p.append(tabs,body);
    if(s.test)body.append(el('small','qaLiveWarn','QA 모드가 켜져 있어 진행도·보상이 저장되지 않습니다.'));
    if(eventTab==='active'){ // 라이브와 같은 배치: 왼쪽 이벤트 목록 · 오른쪽 선택한 이벤트 내용
      body.classList.add('qaEvCols');
      const done=evDone(m),skinDone=!!s.skin,achN=s.ach.filter(a=>a.claimed).length;
      const EV=[{id:'raid',ico:'🎁',name:'레이드 무기 획득 대작전',st:done?'수령 완료':evReady(m)?'보상 받기 가능':'상시 이벤트',ready:evReady(m)},
                {id:'street',img:'assets/skins/octo/street/icon.webp',ico:'👕',name:'스트릿 상훈 스킨 획득',st:skinDone?'해금 완료':'업적 '+achN+'/'+s.ach.length,ready:s.ach.some(achCan)}];
      if(!EV.some(e=>e.id===evPick))evPick='raid';
      const side=el('div','qaEvSide'),main=el('div','qaEvMain');
      for(const e of EV){const b=el('button','qaEvItem'+(e.id===evPick?' on':'')+(e.ready?' qaDot':''));b.type='button';
        let ic;if(e.img){ic=el('img');ic.alt='';ic.src=e.img;ic.onerror=()=>ic.replaceWith(el('span','ico',e.ico))}else ic=el('span','ico',e.ico);
        const t=el('span');t.append(el('b',null,e.name),el('small',null,e.st));b.append(ic,t);b.onclick=()=>{evPick=e.id;showEvent()};side.append(b)}
      if(evPick==='raid'){
        const head=el('div','qaEvHead');const t=el('div');t.append(el('b',null,'보상: 무작위 레이드 무기 1개'),el('small',null,'공용 60% · 전용 40% · +0'));
        const test=el('button',null,'룰렛 미리보기');test.type='button';test.onclick=()=>rewardReel({name:'레이드 무기 확정권',weights:null,preview:true});head.append(t,test);main.append(head);
        for(const [k,l,g] of EV_GOALS)main.append(goal(l,(m.progress||{})[k]||0,g,null,null));
        const b=el('button','gold qaEvClaim',done?'보상 수령 완료':'최종 보상 받기');b.type='button';b.disabled=done||!evReady(m);
        b.onclick=()=>{if(b.disabled)return;b.disabled=true;rewardReel({name:'레이드 무기 확정권',weights:null})};main.append(b);
      }else{
        const head=el('div','qaEvHead');const t=el('div');t.append(el('b',null,'보상: 스트릿 상훈 스킨'),el('small',null,skinDone?'해금 완료 · 캐릭터 화면 › 스킨에서 착용':'업적별 보물상자 3개 수령 시 해금'));head.append(t);main.append(head);
        for(const a of s.ach)main.append(goal(a.name+(a.claimed?' · 수령 완료':''),a.progress,a.goal,null,null));
        const go=el('button','gold qaEvClaim','퀘스트 › 업적에서 받기');go.type='button';go.onclick=()=>showQuest('achv');main.append(go);
      }
      body.append(side,main);    }else body.append(el('p','emptyState','종료된 이벤트가 없습니다.'));
    markLobby();
  };
  /* 퀘스트: 일일 미션 · 업적 */
  let questTab='daily',evPick='raid';
  function showQuest(tab){
    if(tab)questTab=tab;
    const s=ms(),m=s.m,{c,cl}=dailyOf(m);
    const p=showSub('quest','퀘스트');p.classList.add('eventLayout');
    const tabs=tabsOf([['daily','일일 미션'],['achv','업적']],questTab,k=>showQuest(k),k=>k==='daily'?dailyCan(m):s.ach.some(achCan));
    const body=el('div','eventBody qaList');p.append(tabs,body);
    if(s.test)body.append(el('small','qaLiveWarn','QA 모드가 켜져 있어 진행도·보상이 저장되지 않습니다.'));
    const again=()=>showQuest();
    if(questTab==='daily'){
      const n=DAILY.filter(([k,,g])=>(c[k]||0)>=g).length;
      const head=el('div','qaListHead');head.append(el('h3',null,'일일 미션'),el('small',null,'매일 00:00 초기화 (한국 시간) · '+n+'/'+DAILY.length));body.append(head);
      for(const [k,l,g,t,amt] of DAILY)body.append(goal(l,c[k]||0,g,chip(t,amt),cbtn(!!cl[k],canD(m,k),()=>claim('d:'+k,'daily',again))));
      body.append(goal('일일 미션 모두 완료',n,DAILY.length,chip('box',1),cbtn(!!cl.all,canD(m,'all'),()=>claim('d:all','daily',again))));
      const foot=el('div','qaListFoot');const all=el('button','gold','보상 모두 받기');all.type='button';all.disabled=!dailyCan(m);
      all.onclick=()=>{if(all.disabled)return;all.disabled=true;claim('all','daily',again)};
      foot.append(all,el('small',null,'진행도는 전투에서 자동으로 올라갑니다'));body.append(foot);
    }else{
      const head=el('div','qaListHead');head.append(el('h3',null,'업적'),el('small',null,'보물상자: 장비 40% · 골드 40% · 양말 20%'));body.append(head);
      for(const a of s.ach)body.append(goal(a.name,a.progress,a.goal,chip('chest',1),cbtn(a.claimed,achCan(a),()=>claim('a:'+a.id,'event',again)),a.desc));
      body.append(el('small','qaRankNote','장비 등급: 일반 20 · 고급 35 · 희귀 30 · 영웅 12 · 전설 3 · 업적 보물상자 3개를 받으면 스트릿 상훈 스킨 해금'));
    }
    markLobby();
  }
  window.QA_SHOW_QUEST=showQuest;
  /* 로비 아이콘: 로비 그림(1100×619)의 '내 정보' 아이콘 틀을 잘라 퀘스트·공지사항을 같은 모양으로 그림.
     이벤트 아이콘에 그려진 빨간 점은 같은 자리의 그림 조각으로 덮고, 실제로 받을 게 있을 때만 점 표시 */
  const IW=1100,IH=619,SX=0,SW=140,SH=62,Y0=8,STEP=61; // 아이콘 칸: 가로 0~140, 세로 62 · 칸 간격 61 (내 정보 칸 위쪽 y=8)
  const lob={};
  function iconCanvas(img,kind){
    const K=4,c=document.createElement('canvas');c.width=SW*K;c.height=SH*K;const g=c.getContext('2d');g.scale(K,K);
    g.save();g.beginPath();
    if(kind==='event'){g.arc(58,14.8,9.5,0,Math.PI*2)} // 그려진 빨간 점 자리만 덮음
    else{g.arc(39,31,24.5,0,Math.PI*2);g.roundRect(55,14,79,35,17.5)}
    g.clip();g.drawImage(img,SX,Y0,SW,SH,0,0,SW,SH);g.restore();
    if(kind==='event')return c;
    // 원 안 그림(사람) 지우고 새 그림
    const rg=g.createRadialGradient(39,25,2,39,31,19);rg.addColorStop(0,'#26324c');rg.addColorStop(1,'#0c1220');
    g.fillStyle=rg;g.beginPath();g.arc(39,31,18.3,0,Math.PI*2);g.fill();
    g.strokeStyle='#f0cf86';g.fillStyle='#f0cf86';g.lineWidth=1.9;g.lineJoin='round';g.lineCap='round';
    if(kind==='quest'){ // 체크 목록
      g.beginPath();g.roundRect(30.5,20.5,17,21,2.5);g.stroke();
      g.fillStyle='#0c1220';g.fillRect(35,18.5,8,4);g.strokeRect(35,18.5,8,4);
      g.lineWidth=1.6;for(const y of [27,32,37]){g.beginPath();g.moveTo(33,y);g.lineTo(34.6,y+1.5);g.lineTo(37,y-1.4);g.stroke();g.beginPath();g.moveTo(39,y);g.lineTo(45,y);g.stroke()}
    }else{ // 확성기
      g.beginPath();g.moveTo(29,28);g.lineTo(35,28);g.lineTo(46,22);g.lineTo(46,40);g.lineTo(35,34);g.lineTo(29,34);g.closePath();g.stroke();
      g.beginPath();g.moveTo(32.5,34.5);g.lineTo(34.5,40.5);g.stroke();
      g.lineWidth=1.4;g.beginPath();g.arc(46,31,4.5,-0.9,0.9);g.stroke();
    }
    // 이름표 글자 지우고 새 글자
    g.fillStyle='#0d1424';g.beginPath();g.roundRect(63.5,19,61,24,10);g.fill();
    g.fillStyle='#eef0f6';g.font='600 12.5px system-ui,"Apple SD Gothic Neo","Malgun Gothic",sans-serif';g.textAlign='center';g.textBaseline='middle';
    g.fillText(kind==='quest'?'퀘스트':'공지사항',94,31.5);
    return c;
  }
  function placeIco(node,slot){node.style.cssText='position:absolute;left:'+(SX/IW*100)+'%;top:'+((Y0+STEP*slot)/IH*100)+'%;width:'+(SW/IW*100)+'%;height:'+(SH/IH*100)+'%'}
  function lobbyIcons(){
    const L=$id('lobby'),img=L&&L.querySelector('img');if(!img)return;
    if(!img.complete||!img.naturalWidth){img.addEventListener('load',lobbyIcons,{once:true});return}
    if(img.naturalWidth!==IW||img.naturalHeight!==IH)return; // 다른 로비 그림이면 건드리지 않음
    const mk=(kind,slot,btn)=>{const n=document.createElement(btn?'button':'div');n.className='qaLobbyArt';placeIco(n,slot);
      const c=iconCanvas(img,kind);c.style.cssText='width:100%;height:100%;display:block';n.append(c);L.append(n);return n};
    lob.event=mk('event',1,false);lob.event.style.pointerEvents='none';
    lob.quest=mk('quest',2,true);lob.quest.setAttribute('aria-label','퀘스트');lob.quest.onclick=()=>showQuest('daily');
    lob.notice=mk('notice',3,true);lob.notice.setAttribute('aria-label','공지사항');lob.notice.onclick=()=>notices();
    markLobby();
  }
  function markLobby(){
    const d=dots();
    const ev=document.querySelector('#lobby [data-nav="event"]');if(ev)ev.classList.remove('qaDot');
    for(const k of ['event','quest','notice'])if(lob[k])lob[k].classList.toggle('qaOn',!!d[k]);
  }
  window.QA_MARK_LOBBY=markLobby;
  lobbyIcons();
  setInterval(()=>{if(document.visibilityState==='visible'&&$id('lobby')&&!$id('lobby').hidden){MS=null;markLobby()}},5000);

  /* ---------- 랭킹: 라이브 서버 순위 · 보상 수령 ---------- */
  window.QA_LIVE_RANK=true;
  let rankSeq=0;
  const nameOf=k=>{const r=roster.find(v=>v[1]===k);return r?r[0]:k};
  function rankRow(a,b,c,cls){const l=el('div','rankLine qaRankRow'+(cls?' '+cls:''));l.append(el('span',null,a),el('span',null,b),c instanceof Node?c:el('span',null,c));return l}
  const waveBox=r=>r===1?'황금 장비 상자':r<=3?'은빛 장비 상자':'동빛 장비 상자';
  if(typeof showRank==='function'){
    const sr=showRank;
    showRank=function(){
      const out=sr.apply(this,arguments),seq=++rankSeq,tab=rankTab,per=rankPeriod,ch=rankCharacter;
      const page=$id('subPage'),list=page&&page.querySelector('.utilityScroll'),empty=list&&list.querySelector('.emptyState'),bottom=page&&page.querySelector('.utilityBottom');
      if(!list)return out;
      if(empty)empty.textContent='서버에서 불러오는 중…';
      const done=()=>seq===rankSeq&&$id('subPage')===page&&page.isConnected;
      const fill=rows=>{if(empty)empty.remove();
        if(!rows.length)list.append(el('p','emptyState','아직 기록이 없어요.'));
        let mine=null;
        rows.forEach((x,i)=>{const n=x.rank||i+1;if(x.mine)mine={n,x};
          list.append(rankRow(['🥇','🥈','🥉'][n-1]||String(n),x.name+(x.character?' · '+x.character:''),tab==='wave'?'W'+(x.wave||0):(Number(x.damage)||0).toLocaleString(),(n<=3?'top'+n:'')+(x.mine?' mine':'')))});
        if(bottom)bottom.textContent=mine?'내 순위 '+mine.n+'위 · '+(tab==='wave'?'W'+mine.x.wave:(Number(mine.x.damage)||0).toLocaleString()):bottom.textContent.replace(/내 순위 —$/,'내 순위 순위권 밖');
      };
      const rewards=(items,label)=>{if(empty)empty.remove();
        const head=list.querySelector('.rankLine');if(head)[...head.children].forEach((s,i)=>s.textContent=['순위','보상','받기'][i]);
        if(!items.length)list.append(el('p','emptyState','받을 수 있는 보상이 없어요.'));
        for(const r of items){
          const b=el('button',r.can?'gold':'',r.state==='claimed'||r.state==='done'?'수령 완료':r.can?'받기':'대기');b.type='button';b.disabled=!r.can;
          b.onclick=async()=>{if(b.disabled)return;b.disabled=true;b.textContent='받는 중…';
            let x;try{x=tab==='wave'?await H.rank.claimWave(r.id):await H.rank.claimRaid(r.id)}catch(e){x={ok:false,msg:e.message||'수령 실패'}}
            reload();if(done()||$id('subPage')?.isConnected)showRank();open(x.ok?'보상 획득':'보상 받기',x.msg)};
          list.append(rankRow(...label(r),b));
        }
        const rules=tab==='wave'?'1위 황금 · 2~3위 은빛 · 4위 이하 동빛 장비 상자 (시즌 종료 시)':'1위 양말15·강화석5 · 2위 12·4 · 3위 10·3 · 4~5위 7·2 · 6위 이하 5·1 (누적 피해 1,000 이상)';
        list.append(el('small','qaRankNote',rules));
      };
      const fail=e=>{if(!done())return;if(empty)empty.textContent=(e&&e.message)||'서버에 연결하지 못했어요.'};
      (async()=>{try{
        if(tab==='wave'){
          if(per==='reward'){const v=await H.rank.wave('rewards');if(done())rewards(v.rewards,r=>[r.rank+'위 · '+(r.period||''),waveBox(r.rank)]);return}
          const v=await H.rank.wave(per==='past'?'all':'period');if(!done())return;
          fill(v.rows.filter(x=>ch==='all'||x.character===nameOf(ch)));
          if(per==='past')list.append(el('small','qaRankNote','전체 기간 최고 기록'));
        }else{
          const v=await H.rank.raid();if(!done())return;
          if(per==='reward')rewards(v.rewards,r=>[r.label,[r.shards?'양말 '+r.shards:'',r.stones?'강화석 '+r.stones:'',r.gold?'골드 '+r.gold.toLocaleString():'',r.id==='recruit:jiyoung'?'지영 영입':''].filter(Boolean).join(' · ')||'보상']);
          else{const rows=per==='past'?v.yesterday:v.today;fill(rows);
            if(bottom&&!rows.some(x=>x.mine))bottom.textContent=(per==='past'?'어제 기록':'오늘 내 피해 '+(v.myDamage||0).toLocaleString())+' / 내 순위 순위권 밖'}
        }
      }catch(e){fail(e)}})();
      return out;
    };
  }

  /* ---------- 내 정보: 오늘 출석은 라이브 일일 미션 기록(게임 접속하기)으로 ---------- */
  if(typeof showProfile==='function'){
    const sp=showProfile;
    showProfile=function(){
      const r=sp.apply(this,arguments);
      try{const c=((H.mission.state().m||{}).daily||{}).counts||{};
        document.querySelectorAll('#subPage .stat').forEach(row=>{if(row.firstChild&&row.firstChild.textContent==='오늘 출석')row.lastChild.textContent=Number(c.login)>=1?'완료':'미완료'})}catch{}
      return r};
  }

  /* ---------- 모드 선택 · 내 정보: 라이브 레이드 값 ---------- */
  function raidStats(){
    const S=window.QA_MISSIONS&&window.QA_MISSIONS.state;if(!S)return;S.live=true;
    const r=H.rank.raidMenu();
    if(r){S.raidLeft=r.left;S.raidDmg=r.my;S.raidHp=r.max?Math.max(0,Math.round(r.hp/r.max*100))+'%':'—'}
    else{S.raidLeft=3;S.raidDmg=0;S.raidHp=H.rank.me().nickname?'불러오는 중':'닉네임 등록 후 표시'}
  }
  const rl=reload;reload=function(){rl();raidStats()};window.QA_RELOAD=reload;raidStats();
  H.rank.raidRefresh().then(v=>{if(v){raidStats();if(typeof subPage==='undefined'||!subPage)try{render()}catch{}}});

  /* ---------- 문구: 시연 → 라이브 연결 ---------- */
  const PHRASES=[
    [/^.*저장 데이터 사본만 사용.*$/,'통합 QA · 라이브 저장 연결'],
    [/^.*QA 사본 · 실제 전투 및 원본 저장 변경 없음.*$/,'통합 QA 빌드 · 전투·저장은 라이브와 같음'],
    ['QA 시연 · 실제 계정 지급 없음','라이브 저장 데이터에 지급됨'],
    ['윤곤 영입 시연 · 실제 영입 및 데이터 변경 없음','단골 30회 달성 시 윤곤 영입 (라이브와 같음)'],
    ['시연 데이터 · 실제 계정 미연결','라이브 저장 데이터 연결됨'],
    ['QA 시연 확률표','라이브와 같은 확률표'],
    ['시연 보상 수령 완료','보상 수령 완료'],['시연 보상 받기','보상 받기'],
    ['시연 골드 ','보유 골드 '],[' · QA 시연',''],[' · QA 시연',''],
    [' · QA 미리보기',''],['미착용 · QA 예시','미착용'],[' (QA 예시)',''],[' · QA 이미지 미리보기',''],['QA 컷신 이미지 미리보기','컷신 다시 보기'],[' 획득 (QA)',' 획득'],
  ];
  function relabel(){
    const sb=$id('qaSkinBtn');if(sb){let n=0;try{n=H.skin.list(liveKey(roster[chosen][1])).length}catch{}if(sb.hidden!==(n<2))sb.hidden=n<2} // 스킨이 있는 캐릭터만
    const tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
    while((n=tw.nextNode())){
      const v=n.nodeValue;if(!v||!/시연|사본|QA/.test(v))continue;let x=v;
      for(const [a,b] of PHRASES)x=typeof a==='string'?x.split(a).join(b):x.replace(a,b);
      if(x!==v)n.nodeValue=x;
    }
  }
  relabel();new MutationObserver(relabel).observe(document.body,{childList:true,subtree:true,characterData:true});
})();
