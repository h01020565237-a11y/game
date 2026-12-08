/* QA 애드온: 스토리 = 영입 미션 목록 바로 표시 (캐릭터 선택 창 없음)
   - 라이브 index.html의 STORY_ORDER / STORY_MISSIONS / WAVE_MISSIONS와 같은 순서·조건·출전 캐릭터.
   - 출전 캐릭터는 미션마다 정해져 있어서 따로 고르지 않음(기섭 영입만 동기 또는 현곤 중 선택 버튼 2개).
   - 영입 상태는 V22가 읽은 저장 사본(qaRecruit)만 읽음. 아무것도 쓰지 않음. 실제 전투는 시작하지 않음(QA 안내 팝업). */
(function(){
  if(typeof showStory!=='function')return;
  const NAME={suit:'동기',summoner:'현곤',support:'은숙',runner:'기섭',octo:'상훈',stripe:'경수',bear:'정용',soccer:'재한',gyeongchan:'경찬',daegeon:'대건'};
  const M=[
    {id:'hyeongon', reward:'summoner',requires:['suit'],    players:['suit'],          title:'대화역 사건',          sub:'웨이브 생존전',                         target:'3~5분', scenes:[1,6]},
    {id:'eunsuk',   reward:'support', requires:['summoner'],players:['summoner'],      title:'새벽별교회를 지켜라',  sub:'보호 방어전 + 보스',                    target:'4~6분', scenes:[7,13]},
    {id:'giseop',   reward:'runner',  requires:['support'], players:['suit','summoner'],any:true,title:'자기애의 화신을 잡아라',sub:'추격·돌진 회피 + 보스',target:'5~7분', scenes:[14,19]},
    {id:'sanghun',  reward:'octo',    requires:['runner'],  players:['runner'],        title:'삐진 쭈꾸미의 먹물 지대',sub:'먹물·촉수 함정 + 다수 적 + 보스',      target:'5~7분', scenes:[20,24]},
    {id:'gyeongsu', reward:'stripe',  requires:['octo'],    players:['octo'],          title:'그림자 속의 경수',     sub:'은신·기습 대응 + 분신 구별 보스',       target:'6~8분', scenes:[25,30]},
    {id:'jeongyong',reward:'bear',    requires:['stripe'],  players:['summoner'],      title:'분노의 거대 백곰',     sub:'다단계 전투 + 최종 보스',               target:'8~10분'},
    {id:'jaehan',   reward:'soccer',  requires:['bear'],    players:['summoner'],      title:'빗길의 분노',          sub:'폭우 속 도로 · 재한이를 응징하라!',     target:'7~9분'},
    // 라이브에서 나중에 추가된 미션 (index.html SINGLE_MISSIONS.push 와 같은 조건)
    {id:'gyeongchan_escape',reward:'gyeongchan',requires:['suit','summoner','support','runner','octo','stripe','soccer','bear'],players:['runner'],title:'경찬이를 잡아라!',sub:'복도 전투 → 교실 보스전',target:'2단계 · 경찬 처치'},
    {id:'daegeon_trial',reward:'daegeon',requires:['gyeongchan'],players:['bear'],title:'특공무술의 달인',sub:'대련 → 생존력 시험 → 최종 보스',target:'5~7분'}
  ];
  const demo=()=>typeof qaRecruit==='undefined'||!qaRecruit;
  const has=k=>!demo()&&qaRecruit.has(qaKey(k));
  const face=k=>{const r=roster.find(v=>v[1]===k);return r&&r[2]||'assets/characters/'+k+'-portrait-001.png'};

  // 전투 준비 화면 '미션 선택'용 (qa-missions.js에서 읽기만)
  Object.defineProperty(window,'QA_STORY_M',{get:()=>M.map(ms=>({id:ms.id,players:ms.players,name:NAME[ms.reward]+' 영입',title:ms.title,got:has(ms.reward),open:demo()||(ms.requires.every(has)&&ms.players.some(has))}))});
  function playScenes(ms){ // 기존 '스토리 다시보기' 팝업의 해당 사건을 바로 엶
    showTheaterPopup();
    const b=[...document.querySelectorAll('#mb .theaterPopup button')].find(x=>x.textContent.startsWith(NAME[ms.reward]));
    if(b)b.click();
  }
  function start(ms,k){
    if(typeof window.QA_LAUNCH_STORY==='function')return window.QA_LAUNCH_STORY(ms.id,k); // 통합 빌드: 라이브 전투 시작
    open(NAME[ms.reward]+' 영입 · '+ms.title, location.protocol==='file:'
      ?'파일을 더블클릭해서 열면 실제 전투와 연결되지 않습니다. 사이트에 올린 뒤 qa/index-qa.html 주소로 열어 주세요.'
      :'새 UI 단독 미리보기라 전투는 시작하지 않습니다. 실제 전투는 qa/index-qa.html에서 열어 주세요.');
  }

  // 다른 화면으로 갈 때 스토리 전용 배치(qaStory)를 떼어 냄 (안 떼면 어달밤 그림 칸이 0 높이로 찌그러짐)
  const origSub=showSub;
  showSub=function(){const p=origSub.apply(this,arguments);if(p&&p.classList)p.classList.remove('qaStory');else document.getElementById('subPage').classList.remove('qaStory');return p};
  showStory=function(){
    const p=showSub('story','스토리');p.classList.add('subMenu','qaStory');
    const head=document.createElement('div');head.className='storyHead';
    const h=document.createElement('h3');h.textContent='스토리 미션';
    const re=document.createElement('button');re.textContent='▶ 스토리 다시보기';re.onclick=showTheaterPopup;
    head.append(h,re);p.append(head);
    const list=document.createElement('div');list.className='qaStoryList';
    M.forEach((ms,n)=>{
      const got=has(ms.reward),open_=demo()||(ms.requires.every(has)&&ms.players.some(has));
      const card=document.createElement('div');card.className='qaMission'+(got?' done':'')+(open_?'':' locked');
      const no=document.createElement('span');no.className='qaNo';no.textContent=String(n+1).padStart(2,'0');
      const im=document.createElement('img');im.alt='';im.src=face(ms.reward);im.onerror=()=>im.style.visibility='hidden';
      const info=document.createElement('div');info.className='qaInfo';
      const who=ms.players.map(k=>NAME[k]).join(ms.any?' 또는 ':' + ');
      const state=got?'영입 완료':open_?(demo()?'시연 · 도전 가능':'도전 가능'):'잠김';
      info.innerHTML='<b></b><span></span><small></small>';
      info.children[0].textContent=NAME[ms.reward]+' 영입 · '+ms.title;
      info.children[1].textContent=ms.sub;
      info.children[2].textContent=open_?('출전: '+who+' · 목표 '+ms.target+' · '+state)
        :('조건: '+ms.requires.filter(k=>!has(k)).map(k=>NAME[k]).join('·')+' 영입 시 해금');
      const btns=document.createElement('div');btns.className='qaBtns';
      if(open_){
        for(const k of ms.players){if(!demo()&&!has(k))continue;
          const b=document.createElement('button');b.className='gold';
          b.textContent=ms.players.length>1?NAME[k]+'(으)로 출전':got?'다시 도전':'시작';b.onclick=()=>start(ms,k);btns.append(b)}
      }else{const l=document.createElement('span');l.className='qaLock';l.textContent='🔒';btns.append(l)}
      card.append(no,im,info,btns);list.append(card);
    });
    p.append(list);
  };
})();

/* QA 애드온: 어달밤 '확률 보기' 정갈한 표로 (값은 V22의 eoMenus·rewardNames 그대로 읽기만 함) */
(function(){
  if(typeof showShop!=='function')return;
  function oddsTable(){
    const wrap=document.createElement('div');wrap.className='qaOdds';
    const tb=document.createElement('table');
    const thead=tb.createTHead().insertRow();
    thead.insertCell().outerHTML='<th>보상</th>';
    for(const m of eoMenus){const th=document.createElement('th');th.innerHTML='<b></b><small></small>';
      th.children[0].textContent=m.name;th.children[1].textContent=m.price.toLocaleString()+'G';thead.append(th)}
    const body=tb.createTBody();
    rewardNames.forEach((n,i)=>{
      if(!eoMenus.some(m=>m.weights[i]))return;
      const tr=body.insertRow();if(i>=5)tr.className='hi';else if(i>=4)tr.className='mid';
      const c0=tr.insertCell();c0.className='nm';
      const dot=document.createElement('i');dot.style.background=rewardColors[i];c0.append(dot,document.createTextNode(n));
      for(const m of eoMenus){const td=tr.insertCell();const v=m.weights[i];
        if(!v){td.textContent='—';td.className='z'}else{td.innerHTML='<span></span><em></em>';td.children[0].textContent=v+'%';td.children[1].style.width=Math.min(100,v*2)+'%';td.children[1].style.background=rewardColors[i]}}
    });
    const foot=body.insertRow();foot.className='amt';const f0=foot.insertCell();f0.textContent='수량';
    for(const m of eoMenus){const td=foot.insertCell();td.append('골드 '+m.gold[0].toLocaleString()+'~'+m.gold[1].toLocaleString(),document.createElement('br'),'강화석 '+m.stone[0]+'~'+m.stone[1])}
    const note=document.createElement('small');note.className='qaOddsNote';note.textContent='QA 시연 확률표 · 장비 등급은 당첨 시 부위·전용 여부가 따로 정해집니다.';
    wrap.append(tb,note);return wrap;
  }
  const orig=showShop;
  showShop=function(){const r=orig.apply(this,arguments);
    const b=[...document.querySelectorAll('#subPage button')].find(x=>x.textContent.trim()==='확률 보기');
    if(b)b.onclick=()=>open('상품별 보상 확률',oddsTable());
    return r};
})();