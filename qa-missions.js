/* QA 애드온: 라이브에 있는데 QA 빌드에 없던 것 채우기
   1) 이벤트 화면에 '일일 미션' · '업적' 탭 + '공지사항' (라이브 mission-live-script · ACHIEVEMENTS · ACHV_CHEST 값 그대로)
   2) 남아 있던 '준비 중 / 미연결' 문구 자리를 QA에서 동작하는 화면으로 교체 (랭킹 · 전투 준비 · 모드 정보 · 내 정보)
   진행도·수령 기록은 QA 메모리에만 둠. 저장 데이터(localStorage)는 읽기만 하고 쓰지 않음.
   보상은 받는 순간 '수령 완료'로 먼저 표시한 뒤 지급 → 연타·중복 수령 막음. */
(function(){
  if(typeof showEvent!=='function')return;
  const $id=id=>document.getElementById(id);
  const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
  const rnd=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
  const pick=w=>{let r=Math.random()*w.reduce((a,b)=>a+b,0);for(let i=0;i<w.length;i++){r-=w[i];if(r<0)return i}return w.length-1};
  const day=()=>new Date(Date.now()+32400000).toISOString().slice(0,10);

  /* ---------- 라이브 데이터 (index.html과 같은 값) ---------- */
  const DAILY=[['login','게임 접속하기',1,'gold',200],['kill','적 100마리 처치',100,'gold',300],['waveRun','웨이브 모드 완료',1,'stones',5],['raid','월드 레이드 참여',1,'gold',300],['skill','스킬 20회 사용',20,'mats',5]];
  const QA_STEP={login:1,kill:25,waveRun:1,raid:1,skill:5};
  const BOX_GRADE=[30,38,26,5,1]; // 라이브 seasonGrade(15) 구간
  const ACH=[
    {id:'octo_recruit',name:'상훈 영입',desc:'상훈을 영입하기',goal:1,step:1},
    {id:'octo_wave10',name:'상훈으로 10웨이브 클리어',desc:'무한 웨이브에서 상훈으로 10웨이브 이상 클리어',goal:10,step:5},
    {id:'octo_raid5000',name:'상훈으로 레이드 피해량 5,000',desc:'월드 레이드 한 번의 도전에서 상훈으로 피해량 5,000 이상',goal:5000,step:1000}
  ];
  const CHEST={kinds:[['gear',40],['gold',40],['shards',20]],gearGrade:[20,35,30,12,3],gold:[1000,2000],shards:[5,10]};
  const NOTICES=[{id:'20261203-missions',title:'일일 미션 및 이벤트 추가',type:'업데이트',date:'2026.12.03',body:'일일 미션 및 이벤트가 추가되었습니다.\n일일 미션을 완료하고 보상을 받아 보세요. 레이드 무기 획득 대작전과 스트릿 상훈 스킨 획득 이벤트를 진행할 수 있습니다.\n기존 상훈 업적 진행도와 수령 기록은 그대로 유지됩니다.'}];
  const SKIN_ICON='assets/skins/octo/street/icon.webp';
  const CUR={gold:['골드','cur-gold.png'],stones:['강화석','cur-stone.png'],mats:['제작 재료','cur-material.png'],shards:['지찬의 냄새나는 양말','cur-sock.png']};

  /* ---------- QA 메모리 상태 (저장 데이터에서 한 번 읽어 와서 시작) ---------- */
  const S={day:'',counts:{},claimed:{},ach:{},achClaimed:{},read:new Set(),skin:false,raidLeft:3,raidDmg:0,seeded:undefined};
  function seed(){
    const snap=typeof qaSnapshot!=='undefined'?qaSnapshot:null;
    if(S.seeded===snap&&S.day===day())return;
    S.seeded=snap;S.day=day();S.counts={login:1};S.claimed={};S.ach={};S.achClaimed={};S.skin=false;
    const m=snap&&snap.missionLiveV1;
    if(m&&m.daily&&m.daily.day===S.day){Object.assign(S.counts,m.daily.counts||{});Object.assign(S.claimed,m.daily.claimed||{});S.counts.login=1}
    if(snap){try{const a=JSON.parse(localStorage.getItem('battlelab.achv.v1')||'null');if(a&&a.v===1){Object.assign(S.achClaimed,a.claimed||{});for(const x of ACH)if(a.done&&a.done[x.id])S.ach[x.id]=x.goal}}catch{}}
    S.skin=ACH.every(a=>S.achClaimed[a.id]);
  }
  const octoIdx=()=>roster.findIndex(r=>r[1]==='octo');
  function achProgress(a){
    let v=S.ach[a.id]||0;
    if(a.id==='octo_recruit'&&qaOwned(octoIdx()))v=Math.max(v,1);
    if(a.id==='octo_wave10'&&typeof qaBest!=='undefined')v=Math.max(v,Number(qaBest[qaKey('octo')]?.wave)||0);
    return Math.min(a.goal,v);
  }
  const dailyDone=k=>{const d=DAILY.find(x=>x[0]===k);return (S.counts[k]||0)>=d[2]};
  const allCount=()=>DAILY.filter(d=>dailyDone(d[0])).length;
  const canDaily=k=>k==='all'?!S.claimed.all&&allCount()===DAILY.length:!S.claimed[k]&&dailyDone(k);
  const canAch=a=>!S.achClaimed[a.id]&&achProgress(a)>=a.goal;
  const unreadNotice=()=>NOTICES.some(n=>!S.read.has(n.id));
  const claimable=()=>{seed();return DAILY.some(d=>canDaily(d[0]))||canDaily('all')||ACH.some(canAch)};

  /* ---------- 보상 지급 ---------- */
  function grantCur(kind,n){qaRewardGrant({name:CUR[kind][0],amount:n});return CUR[kind][0]+' +'+n.toLocaleString()}
  function grantItem(grade,slot,rate){const it=qaDrawItem(grade,slot,rate);qaRewardGrant({item:it});return it}
  const itemLine=it=>gradeNames[it.grade]+' '+it.name+(it.owner!=null?' ('+roster[it.owner][0]+' 전용)':'');
  function claimDaily(k){ // 성공 시 받은 보상 문구 배열
    if(!canDaily(k))return [];
    S.claimed[k]=true;
    if(k==='all')return ['장비 상자 → '+itemLine(grantItem(pick(BOX_GRADE),Math.floor(Math.random()*4),.25))];
    const d=DAILY.find(x=>x[0]===k);return [grantCur(d[3],d[4])];
  }
  function claimAch(a){
    if(!canAch(a))return null;
    S.achClaimed[a.id]=true;
    const kind=CHEST.kinds[pick(CHEST.kinds.map(x=>x[1]))][0];let got;
    if(kind==='gear')got=itemLine(grantItem(pick(CHEST.gearGrade)));
    else if(kind==='gold')got=grantCur('gold',rnd(...CHEST.gold));
    else got=grantCur('shards',rnd(...CHEST.shards));
    const out=[a.name+' 보물상자 → '+got];
    if(!S.skin&&ACH.every(x=>S.achClaimed[x.id])){S.skin=true;out.push('스트릿 상훈 스킨 해금!')}
    return out;
  }
  function result(title,lines){
    const box=el('div','qaGot');for(const l of lines)box.append(el('p',null,l));
    box.append(el('small',null,'QA 메모리에만 지급 · 실제 저장 데이터는 바뀌지 않습니다.'));
    open(title,box);
  }

  /* ---------- 화면 조각 ---------- */
  function chip(kind,n){
    const c=el('span','qaPrize');
    if(CUR[kind]){const im=el('img');im.alt='';im.src='qa-assets/'+CUR[kind][1];c.append(im);c.title=CUR[kind][0]}
    else{c.append(el('i',null,kind==='box'?'🎁':'🧰'));c.title=kind==='box'?'장비 상자':'보물상자'}
    c.append(el('b',null,'×'+n.toLocaleString()));return c;
  }
  function row(label,n,max,prize,claimBtn,qaFn,sub){
    const r=el('div','eventGoal qaGoal');
    const x=el('span');x.append(el('b',null,label));if(sub)x.append(el('small',null,sub));
    const bar=document.createElement('progress');bar.max=max;bar.value=Math.min(n,max);
    const v=el('b','qaNum',Math.min(n,max).toLocaleString()+'/'+max.toLocaleString());
    const qa=el('button','qaPlus','QA +');qa.type='button';qa.disabled=!qaFn||n>=max;if(qaFn)qa.onclick=()=>{qaFn();showEvent()};
    r.append(x,bar,v,prize||el('span'),qa,claimBtn||el('span'));return r;
  }
  function claimButton(done,ok,fn){
    const b=el('button',ok?'gold':'',done?'수령 완료':'받기');b.type='button';b.disabled=done||!ok;
    b.onclick=()=>{if(b.disabled)return;b.disabled=true;const got=fn();showEvent();if(got&&got.length)result('보상 획득',got)};return b;
  }
  function paintDaily(body){
    const n=allCount();
    const head=el('div','qaDailyHead');head.append(el('h3',null,'일일 미션'),el('small',null,'매일 00:00 초기화 (한국 시간) · '+n+'/'+DAILY.length));body.append(head);
    for(const [k,l,g,t,amt] of DAILY){
      body.append(row(l,S.counts[k]||0,g,chip(t,amt),claimButton(!!S.claimed[k],canDaily(k),()=>claimDaily(k)),k==='login'?null:()=>{
        S.counts[k]=Math.min(g,(S.counts[k]||0)+QA_STEP[k]);
        if(k==='raid'){qaRaid=Math.min(3,qaRaid+1);S.raidDmg+=1000;S.raidLeft=Math.max(0,S.raidLeft-1)}
      }));
    }
    body.append(row('일일 미션 모두 완료',n,DAILY.length,chip('box',1),claimButton(!!S.claimed.all,canDaily('all'),()=>claimDaily('all'))));
    const any=DAILY.some(d=>canDaily(d[0]))||canDaily('all');
    const all=el('button','gold','보상 모두 받기');all.type='button';all.disabled=!any;
    all.onclick=()=>{if(all.disabled)return;all.disabled=true;const got=[];for(const d of DAILY)got.push(...claimDaily(d[0]));got.push(...claimDaily('all'));showEvent();if(got.length)result('보상 획득',got)};
    body.append(all,el('small',null,'QA 진행도 시연 · 실제 미션 기록과 보상은 변경되지 않습니다.'));
  }
  function paintAch(body){
    const top=el('div','qaSkinCard');
    const im=el('img');im.alt='';im.src=SKIN_ICON;im.onerror=()=>im.remove();
    const tx=el('div');tx.append(el('b',null,'스트릿 상훈 스킨'),el('small',null,S.skin?'해금 완료 (QA)':'업적별 보물상자 3개 수령 시 해금'));
    top.append(im,tx);if(S.skin)top.classList.add('done');body.append(top);
    for(const a of ACH){
      const n=achProgress(a);
      body.append(row(a.name,n,a.goal,chip('chest',1),claimButton(!!S.achClaimed[a.id],canAch(a),()=>claimAch(a)),
        ()=>{S.ach[a.id]=Math.min(a.goal,Math.max(S.ach[a.id]||0,n)+a.step)},a.desc));
    }
    const note=el('small',null,'보물상자: 장비 40% · 골드 40% · 양말 20% (장비 등급 일반 20 · 고급 35 · 희귀 30 · 영웅 12 · 전설 3)');
    body.append(note);
  }
  function showNotices(id){
    const n=NOTICES.find(x=>x.id===id);const wrap=el('div','qaNotice');
    if(n){
      S.read.add(n.id);mark();
      const back=el('button',null,'〈 목록');back.type='button';back.onclick=()=>showNotices();
      wrap.append(back,el('h3',null,n.title),el('small',null,n.type+' · '+n.date));
      for(const p of n.body.split('\n'))wrap.append(el('p',null,p));
    }else{
      if(!NOTICES.length)wrap.append(el('p','emptyState','등록된 공지사항이 없습니다.'));
      for(const x of NOTICES){const b=el('button','qaNoticeRow');b.type='button';
        const t=el('b',null,x.title);if(!S.read.has(x.id))t.append(el('em',null,'N'));
        b.append(el('small',null,x.type+' · '+x.date),t);b.onclick=()=>showNotices(x.id);wrap.append(b)}
    }
    open('공지사항',wrap);
  }

  /* ---------- 이벤트 화면: 탭 추가 ---------- */
  const TABS=[['daily','일일 미션'],['active','진행 중'],['achv','업적'],['attend','출석 체크'],['ended','종료']];
  const orig=showEvent;
  showEvent=function(){
    seed();
    const mine=eventTab==='daily'||eventTab==='achv',keep=eventTab;
    if(mine)eventTab='attend';
    try{orig.apply(this,arguments)}finally{eventTab=keep}
    const p=document.querySelector('.eventLayout');if(!p)return;
    const tabs=p.querySelector('.eventTabs'),body=p.querySelector('.eventBody');
    tabs.replaceChildren(...TABS.map(([k,l])=>{const b=el('button',null,l);b.setAttribute('aria-pressed',String(eventTab===k));
      if(k==='daily'&&(DAILY.some(d=>canDaily(d[0]))||canDaily('all'))||k==='achv'&&ACH.some(canAch))b.classList.add('qaDot');
      b.onclick=()=>{eventTab=k;showEvent()};return b}));
    const nb=el('button','qaNoticeBtn','공지사항');nb.type='button';if(unreadNotice())nb.classList.add('qaDot');nb.onclick=()=>showNotices();tabs.append(nb);
    if(eventTab==='daily'){body.replaceChildren();paintDaily(body)}
    else if(eventTab==='achv'){body.replaceChildren();paintAch(body)}
    else if(eventTab==='ended'){body.replaceChildren(el('p','emptyState','종료된 이벤트가 없습니다.'))}
    else if(eventTab==='active'){
      const other=[...body.querySelectorAll('button')].find(b=>b.textContent.trim()==='스트릿 상훈 스킨 획득');
      if(other){other.textContent='스트릿 상훈 스킨 획득 ›';other.onclick=()=>{eventTab='achv';showEvent()}}
      // 이벤트 '월드 레이드 참여 QA +'도 일일 미션 레이드와 같이 오르게(라이브 add('raid')처럼)
      const raidRow=[...body.querySelectorAll('.eventGoal')].find(r=>r.firstChild&&r.firstChild.textContent==='월드 레이드 참여');
      const rb=raidRow&&raidRow.querySelector('button');
      if(rb&&!rb.disabled){const f=rb.onclick;rb.onclick=()=>{S.counts.raid=1;S.raidDmg+=1000;S.raidLeft=Math.max(0,S.raidLeft-1);f()}}
    }
    mark();
  };

  /* 로비 이벤트 버튼에 알림 점 (받을 보상 · 안 읽은 공지) */
  function mark(){
    const b=document.querySelector('#lobby [data-nav="event"]');if(!b)return;
    b.classList.toggle('qaDot',window.QA_CLAIMABLE?window.QA_CLAIMABLE():claimable()||unreadNotice());
  }
  mark();
  new MutationObserver(mark).observe($id('app')||document.body,{attributes:true,attributeFilter:['class']});

  /* ---------- 랭킹: 서버 대신 QA 예시 순위 + 라이브 보상 규칙 ---------- */
  if(typeof showRank==='function'){
    const NAMES=['밤도깨비','주엽짱','라면왕','한강러너','새벽별','쭈꾸미맛집','강화장인','양말수집가','대화역지기','어달밤단골'];
    const origRank=showRank;
    showRank=function(){
      const r=origRank.apply(this,arguments);
      if(window.QA_LIVE_RANK)return r;
      const page=document.querySelector('#subPage'),empty=page&&page.querySelector('.emptyState');if(!empty)return r;
      const list=empty.parentElement,tab=rankTab,reward=rankPeriod==='reward',past=rankPeriod==='past';
      empty.remove();
      if(reward){
        const head=list.querySelector('.rankLine');if(head)[...head.children].forEach((s,i)=>s.textContent=['순위','보상','지급'][i]);
        const rules=tab==='wave'
          ?[['1위','황금 장비 상자','시즌 종료 시'],['2~3위','은빛 장비 상자','시즌 종료 시'],['4위 이하','동빛 장비 상자','시즌 종료 시']]
          :[['1위','양말 15 · 강화석 5','매일 00:00 정산'],['2위','양말 12 · 강화석 4','매일 00:00 정산'],['3위','양말 10 · 강화석 3','매일 00:00 정산'],['4~5위','양말 7 · 강화석 2','매일 00:00 정산'],['6위 이하','양말 5 · 강화석 1','누적 피해 1,000 이상']];
        for(const [a,b,c] of rules){const l=el('div','rankLine qaRankRow');l.append(el('span',null,a),el('span',null,b),el('span',null,c));list.append(l)}
      }else{
        const pool=tab==='wave'&&rankCharacter!=='all'?roster.filter(v=>v[1]===rankCharacter):roster;
        NAMES.forEach((n,i)=>{
          const ch=pool[(i*5+(past?3:0))%pool.length];
          const score=tab==='wave'?'W'+Math.max(1,(past?140:152)-i*11-(i>2?7:0)):(Math.max(1000,(past?41:48)*1000-i*3870)).toLocaleString();
          const l=el('div','rankLine qaRankRow'+(i<3?' top'+(i+1):''));
          l.append(el('span',null,['🥇','🥈','🥉'][i]||String(i+1)),el('span',null,n+' · '+ch[0]),el('span',null,score));list.append(l);
        });
      }
      list.append(el('small','qaRankNote','QA 예시 데이터 · 실제 서버 순위가 아닙니다. 보상 규칙은 라이브와 같습니다.'));
      return r;
    };
  }

  /* ---------- 모드 정보 · 전투 준비 ---------- */
  if(typeof modes!=='undefined'&&typeof render==='function'){
    const origRender=render;
    render=function(){
      try{
        const owned=typeof qaRecruit!=='undefined'&&qaRecruit?qaRecruit.size:roster.length;
        const best=typeof qaBest!=='undefined'?Math.max(0,...Object.values(qaBest).map(x=>Number(x?.wave)||0)):0;
        const set=(m,label,v)=>{const s=modes[m]&&modes[m].s.find(x=>x[0]===label);if(s)s[1]=v};
        set(0,'영입 완료',owned+' / '+roster.length);
        set(1,'개인 최고',best?'W'+best:'기록 없음');
        set(2,'오늘의 도전',S.raidLeft+' / 3');
        set(2,'누적 피해',S.raidDmg.toLocaleString());
        set(2,'공유 보스 체력',S.raidHp||'QA 시연 · 100%');
      }catch{}
      const r=origRender.apply(this,arguments);
      const o=$id('options');
      if(o&&typeof selected!=='undefined'){
        if(selected===1)o.textContent='시작 웨이브: W1 ~ 개인 최고 기록까지 선택';
        else if(selected===2)o.textContent='오늘의 보스: 지찬 · 하루 3회 · 1회 3분 · 00:00 초기화 · 전날 순위 보상';
      }
      return r;
    };
  }
  const prepSub=document.querySelector('.prepGear>small');
  if(prepSub)prepSub.textContent='부위를 누르면 장비 관리로 이동';
  if(typeof setPrep==='function'){
    const origPrep=setPrep;
    setPrep=function(on){
      const r=origPrep.apply(this,arguments);
      const box=$id('prepOptions');
      if(on&&box&&typeof selected!=='undefined'){
        if(selected===2){box.replaceChildren(el('span','qaPrepInfo','오늘 남은 도전 '+S.raidLeft+' / 3 · 1회 3분 · 00:00 초기화'+(S.live?'':' (QA)')))}
        else if(selected===0&&window.QA_STORY_M){
          const l=el('label',null,'미션 ');const s=document.createElement('select');s.setAttribute('aria-label','스토리 미션 선택');
          window.QA_STORY_M.forEach((m,i)=>{const o=new Option(String(i+1).padStart(2,'0')+' '+m.name+' · '+m.title,i);o.disabled=!m.open;s.add(o)});
          const first=window.QA_STORY_M.findIndex(m=>m.open&&!m.got);s.value=String(first<0?0:first);
          l.append(s);box.replaceChildren(l);
        }
      }
      return r;
    };
  }
  // 캐릭터 화면 장비 칸: '장착 정보 미연결' 대신 실제 QA 착용 장비 표시
  const slots=$id('slots');
  if(slots&&typeof updatePrepEquipment==='function'){
    const fix=()=>{if([...slots.querySelectorAll('small')].some(s=>s.textContent==='장착 정보 미연결'))updatePrepEquipment()};
    new MutationObserver(fix).observe(slots,{childList:true,subtree:true,characterData:true});fix();
  }

  /* ---------- 내 정보: 서버 미연결 칸 ---------- */
  if(typeof showProfile==='function'){
    const origProfile=showProfile;
    showProfile=function(){
      const r=origProfile.apply(this,arguments);
      document.querySelectorAll('#subPage .stat').forEach(row=>{
        const k=row.firstChild&&row.firstChild.textContent,v=row.lastChild;
        if(k==='레이드 누적 피해')v.textContent=S.raidDmg.toLocaleString()+(S.live?'':' (QA)');
        else if(k==='닉네임'&&v.textContent==='—')v.textContent='미등록 · 설정 › 계정에서 변경';
        else if(!S.live&&k==='영입 캐릭터'&&v.textContent.startsWith('—'))v.textContent=roster.length+' / '+roster.length+' (시연)';
      });
      return r;
    };
  }
  window.QA_MISSIONS={state:S,claimable};
})();
