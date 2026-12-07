/* QA 애드온: 재화 아이콘 이미지 + 능력치 배지 아이콘
   - 게임 데이터·지급 로직은 건드리지 않음. 화면에 그려진 텍스트/보상 객체를 읽어서 그림만 바꿈.
   - 카툰 UI가 OFF(html.toon 없음)이면 원래 V22 표시 그대로. */
(function(){
  const BASE='qa-assets/';
  // 재화 이름 → 아이콘 파일. 거북이 카드·스킬서는 V22 코드에 아직 없는 재화라 이름만 미리 등록.
  const CUR={
    '골드':'cur-gold.png','G':'cur-gold.png',
    '강화석':'cur-stone.png',
    '제작 재료':'cur-material.png','제작':'cur-material.png',
    '지찬의 냄새나는 양말':'cur-sock.png','지찬의 냄새나는 조각':'cur-sock.png','양말':'cur-sock.png','조각':'cur-sock.png',
    '지영의 졸린 거북이 카드':'cur-card.png','지영의 졸린 조각':'cur-card.png',
    '레이드 무기 확정권':'cur-raid-ticket.png',
    '스킬 강화서':'cur-skill-book.png'
  };
  window.QA_CURRENCY_ICONS=CUR;
  // 캐릭터 전용 장신구(roster 키 → 파일)
  const ACC={suit:'acc-tiepin',summoner:'acc-lightning',support:'acc-heart',runner:'acc-glove',octo:'acc-octopus',stripe:'acc-wristband',
    bear:'acc-paw',soccer:'acc-soccer',fallen:'acc-corrupt',gyeongchan:'acc-medal',yungon:'acc-moon',daegeon:'acc-guard',jiyoung:'acc-hairpin'};
  // 공용 장신구 아이콘 4종(반지·목걸이·팔찌·귀걸이). 지금은 공용 장신구 종류를 나누지 않으므로 전부 목걸이로 표시.
  const ACC_COMMON={ring:'acc-ring',necklace:'acc-necklace',bracelet:'acc-bracelet',earrings:'acc-earrings'},ACC_DEFAULT=ACC_COMMON.necklace;
  window.QA_ACC_ICONS={common:ACC_COMMON,exclusive:ACC};
  // 레이드 장비 4부위(V22가 붙이는 이모지 / 이름 → 파일)
  const RAID={'🍗':'raid-drumstick','🧥':'raid-hoodie','🩴':'raid-slippers','⏰':'raid-clock',
    '지찬의 황금 닭다리':'raid-drumstick','지찬의 후드티':'raid-hoodie','지찬의 슬리퍼':'raid-slippers','지찬의 알람시계':'raid-clock'};
  function itemFile(item){
    if(!item)return null;
    const r=RAID[item.emoji]||RAID[item.name];if(r)return r;
    const acc=item.slot===3||/장신구/.test(item.name||'');
    if(!acc)return null;
    if(typeof item.owner==='number'&&item.owner>=0&&typeof roster!=='undefined'&&roster[item.owner])return ACC[roster[item.owner][1]]||ACC_DEFAULT; // 캐릭터 전용
    return ACC_DEFAULT; // 공용

  }
  const art=file=>{const e=document.createElement('span');e.className='itemArt qaImgArt';e.setAttribute('aria-hidden','true');
    e.style.backgroundImage='url('+BASE+file+'.png)';return e};
  Object.values(ACC).concat(Object.values(RAID),Object.values(ACC_COMMON)).forEach(f=>{const i=new Image();i.src=BASE+f+'.png'});
  if(typeof gearItemArt==='function'){
    const origArt=gearItemArt;
    gearItemArt=function(item,fallback){if(on()){const f=item?itemFile(item):(fallback===-1?ACC_DEFAULT:null);if(f)return art(f)}return origArt(item,fallback)};
  }
  const on=()=>document.documentElement.classList.contains('toon');
  const icon=(file,cls)=>{const i=document.createElement('img');i.src=BASE+file;i.alt='';i.className=cls||'qaCur';i.decoding='async';i.draggable=false;return i};
  // 미리 불러 두기(룰렛 60칸에서 깜빡임 방지)
  new Set(Object.values(CUR)).forEach(f=>{const i=new Image();i.src=BASE+f});

  /* 1) 보상 그림: 룰렛 칸·획득 카드·전투 결과에서 쓰는 qaRewardArt를 감쌈 */
  if(typeof qaRewardArt==='function'){
    const orig=qaRewardArt;
    qaRewardArt=function(r){
      const a=orig(r);
      if(!on()||!r)return a;
      if(r.item){const f=itemFile(r.item);return f?art(f):a}
      const f=CUR[r.name];if(!f)return a;
      const b=document.createElement('b');b.className='rewardSymbol qaCurArt';b.append(icon(f,'qaCurBig'));return b;
    };
  }

  /* 2) 화면 문구에 아이콘 칩 붙이기 */
  function chipify(el){ // #qaGearMoney: "1,234G · 강화석 5 · 제작 3 · 조각 6"
    const txt=el.textContent;if(el.dataset.qaSrc===txt&&el.querySelector('.qaChip'))return;
    const parts=txt.split(' · ');const frag=[];
    for(const p of parts){let m=p.match(/^([\d,]+)G$/),name,val;
      if(m){name='G';val=m[1]}else if((m=p.match(/^(.+?)\s+([\d,]+)$/))){name=m[1];val=m[2]}
      if(!name||!CUR[name])return; // 예상 밖 문구면 원문 유지
      const c=document.createElement('span');c.className='qaChip';c.title=name==='G'?'골드':name;c.append(icon(CUR[name]),document.createTextNode(val));frag.push(c);}
    el.replaceChildren(...frag);el.dataset.qaSrc=txt;
  }
  function prefix(el,file){if(el.querySelector(':scope > img.qaCur'))return;el.prepend(icon(file))}
  // 능력치 줄 배지 종류(라벨 글자로 결정)
  const STAT=[['최고 웨이브','wave'],['개인 최고','trophy'],['주요 보상','gift'],['성장','growth'],['닉네임','user'],['영입','team'],['골드','gold'],['피해 감소','shield'],['피해','sword'],['출석','check'],
    ['체력','heart'],['이동','speed'],['시야','eye'],['공격','sword'],['쿨타임','clock'],['방어','shield']];
  function decorate(root){
    if(!on())return;
    const m=document.getElementById('qaGearMoney');if(m&&m.textContent&&!m.querySelector('.qaChip'))chipify(m);
    root.querySelectorAll('.shopMenu > strong').forEach(s=>{if(/골드/.test(s.textContent))prefix(s,CUR['골드'])});
    root.querySelectorAll('.shopMenu button > span').forEach(s=>{if(/^\d[\d,]*G$/.test(s.textContent.trim()))prefix(s,CUR['골드'])});
    const mt=document.getElementById('mt');if(mt&&CUR[mt.textContent.trim()]&&!mt.querySelector('img'))prefix(mt,CUR[mt.textContent.trim()]);
    root.querySelectorAll('button').forEach(b=>{const t=b.textContent.trim();if((t==='레이드 무기 보상받기'||t==='룰렛만 체험')&&!b.querySelector('img'))prefix(b,CUR['레이드 무기 확정권'])});
    // 제목 엠블럼·메뉴 제목 아이콘 (RPG 테마에서 사용)
    const h1=document.querySelector('#app > header h1');
    if(h1){const t=h1.textContent;const k=/공방|장비/.test(t)?'anvil':/어달밤|상점/.test(t)?'lantern':/이벤트/.test(t)?'gift':/도전|대전|전투/.test(t)?'swords':/스토리/.test(t)?'book':/정보|캐릭터/.test(t)?'user':/랭킹/.test(t)?'trophy':/설정/.test(t)?'gear':'anvil';if(h1.dataset.ico!==k)h1.dataset.ico=k}
    root.querySelectorAll('.shopMenu > strong').forEach(s=>{if(/장비/.test(s.textContent)&&s.dataset.ico!=='hammer')s.dataset.ico='hammer'});
    root.querySelectorAll('.stat > span:first-child').forEach(s=>{if(s.dataset.ico)return;const t=s.textContent;const hit=STAT.find(([k])=>t.includes(k));s.dataset.ico=hit?hit[1]:'star'});
  }
  let queued=false;
  const run=()=>{queued=false;obs.disconnect();try{decorate(document)}finally{obs.observe(document.body,{childList:true,subtree:true,characterData:true})}};
  const obs=new MutationObserver(()=>{if(!queued){queued=true;requestAnimationFrame(run)}});
  run();
  // 카툰 토글 시 다시 그리기(OFF면 원래 문구가 다음 갱신 때 돌아옴)
  new MutationObserver(()=>{if(on())run();else{const m=document.getElementById('qaGearMoney');if(m&&m.dataset.qaSrc&&m.querySelector('.qaChip')){m.textContent=m.dataset.qaSrc}document.querySelectorAll('img.qaCur').forEach(i=>i.remove())}})
    .observe(document.documentElement,{attributes:true,attributeFilter:['class']});
})();
