/* QA 애드온: 장비 관리 화면
   1) 로비 '장비' → 장비 공방 그림 화면 없이 바로 장비 관리. 뒤로 가기는 홈.
   2) 착용 부위 칸 없앰 → 보유 장비 위에 부위 탭(전체/무기/방어구/신발/장신구) + 필터(등급/장비 유형/강화).
   3) 조건 선택 / 직접 선택 → 선택한 장비 일괄 분해.
      보상 공식은 V22 단일 분해와 같음(강화석 1+등급+⌊강화/2⌋, 제작 재료 1+등급).
      잠금·착용 중·레이드 장비는 단일 분해와 같은 규칙으로 선택 불가.
   4) 장비 비교 하단: 착용 중인 장비면 '착용' 대신 '해제'.
   5) 패널 아래 캐릭터 얼굴 목록.
   QA 메모리 안의 값만 바꾸고 원본 저장은 건드리지 않음. */
(function(){
  if(typeof openGear!=='function')return;
  const $id=id=>document.getElementById(id);
  const SLOTS=[0,1,2,3];

  /* 착용 여부: V22의 qaEquipOwner는 item.slot이 없는 기본 장비(시연용)를 못 찾아서
     착용 중인 기본 장비가 분해될 수 있었음 → 부위를 몰라도 전 부위를 확인하도록 보강 */
  function equippedBy(item,slot){
    for(let i=0;i<roster.length;i++){
      for(const s of (slot==null?SLOTS:[slot])){
        const list=qaGearBags[i+':'+s];if(list&&list[demoEquip[i]?.[s]]===item)return i;
      }
    }
    return -1;
  }
  if(typeof qaEquipOwner==='function'){
    const orig=qaEquipOwner;
    qaEquipOwner=function(it){const r=orig(it);return r>=0||!it?r:equippedBy(it,it.slot)};
  }

  /* 1) 로비 장비 버튼 → 바로 장비 관리 */
  if(typeof showWorkshop==='function'){
    const origWS=showWorkshop;
    showWorkshop=function(){
      origWS.apply(this,arguments);
      const b=[...document.querySelectorAll('#subPage button')].find(x=>x.textContent.trim()==='장비 확인 · 장착');
      if(b){b.click();$id('home').textContent='‹ 홈'}
    };
    const origClose=closeGear;
    closeGear=function(){
      endSelect();
      if(typeof gearFromHome!=='undefined'&&gearFromHome){
        gearFromHome=false;gearing=false;$id('app').classList.remove('gearing');$id('gearPage').hidden=true;$id('start').hidden=false;
        showHome();return;
      }
      return origClose.apply(this,arguments);
    };
  }

  /* 상태(QA 화면 전용) */
  const st={view:'bag',tab:'all',grade:'all',type:'all',lv:'all',select:false,picked:new Set()};
  const TYPES=[['all','전체 유형'],['공용','공용'],['전용','캐릭터 전용'],['경량','경량'],['중량','중량']];
  const LVS=[['all','전체 강화'],['0','+0'],['1-3','+1 ~ +3'],['4-6','+4 ~ +6'],['7-10','+7 이상']];
  const reward=it=>({stones:1+it.grade+Math.floor(it.lv/2),mats:1+it.grade});
  const canBreak=(it,s)=>!it.removed&&!it.locked&&it.grade!==5&&equippedBy(it,s)<0;
  const keyOf=(s,i)=>s+':'+i;
  function passes(it){
    if(it.removed)return false;
    if(st.grade!=='all'&&Number(st.grade)!==it.grade)return false;
    if(st.type!=='all'){const k=String(it.kind||'');if(st.type==='전용'?!/전용/.test(k):!k.includes(st.type))return false}
    if(st.lv!=='all'){const [a,b]=st.lv.split('-').map(Number);if(it.lv<a||it.lv>(b??a))return false}
    return true;
  }
  function visible(){
    const out=[];
    for(const s of st.tab==='all'?SLOTS:[Number(st.tab)])gearChoices(s).forEach((it,i)=>{if(it&&passes(it))out.push({it,s,i})});
    return out;
  }

  /* 2) 부위 탭 + 필터 + 선택 줄 만들기(한 번) */
  function sel(label,list,key){
    const e=document.createElement('select');e.setAttribute('aria-label',label);
    e.append(...list.map(([v,t])=>new Option(t,v)));e.value=st[key];
    e.onchange=()=>{st[key]=e.value;if(st.select)prune();paintBag()};return e;
  }
  function build(){
    if($id('qaGearTabs'))return;
    const bag=$id('gearBag');if(!bag)return;
    const col=bag.parentElement;
    const tabs=document.createElement('div');tabs.id='qaGearTabs';tabs.setAttribute('role','tablist');
    const filt=document.createElement('div');filt.id='qaGearFilters';
    const gradeList=[['all','전체 등급'],...gradeNames.map((n,g)=>[String(g),n])];
    filt.append(sel('등급',gradeList,'grade'),sel('장비 유형',TYPES,'type'),sel('강화',LVS,'lv'));
    const bar=document.createElement('div');bar.id='qaSelBar';
    const view=document.createElement('div');view.id='qaGearView';view.setAttribute('role','tablist');
    const craft=document.createElement('div');craft.id='qaCraft';
    col.insertBefore(view,col.querySelector('h3')||bag);col.insertBefore(tabs,bag);col.insertBefore(filt,bag);col.insertBefore(bar,bag);col.append(craft);
    const info=document.createElement('div');info.id='qaCraftInfo';
    const rh=$id('gearCompare').parentElement.querySelector('h3');if(rh)rh.textContent='장비 정보';$id('gearCompare').after(info);
    // 보유 재화 → 화면 맨 오른쪽 위(헤더)
    const money=$id('qaGearMoney'),head=document.querySelector('#app > header');if(money&&head){const badge=head.querySelector(':scope > small:not(#qaGearMoney)');head.insertBefore(money,badge||null)}
    const f=$id('qaGradeFilter');if(f){f.value='all';qaGearFilter='all'}
    // 장착/해제 버튼
    $id('gearEquip').onclick=()=>{
      const it=gearChoices(gearSlotIndex)[gearPick];if(!it||it.removed)return;
      if(gearState()[gearSlotIndex]===gearPick){gearState()[gearSlotIndex]=-1;paintGear();$id('gearNotice').textContent=it.name+' 해제';return}
      qaEquipSelected();
    };
  }
  function paintTabs(){
    const eq=gearState();
    $id('qaGearTabs').replaceChildren(...[['all','전체'],...gearKinds.map((n,i)=>[String(i),n])].map(([v,t])=>{
      const b=document.createElement('button');b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-selected',String(st.tab===v));
      b.textContent=t;
      if(v!=='all'){const it=gearChoices(Number(v))[eq[Number(v)]];if(it){const d=document.createElement('i');d.className='qaEqDot';d.style.background=qaGradeColors[it.grade];d.title='착용: '+it.name+' +'+it.lv;b.append(d)}}
      b.onclick=()=>{if(st.tab===v)return;st.tab=v;if(v!=='all'){gearSlotIndex=Number(v);gearPick=-1}if(st.select)prune();paintGear()};
      return b}));
  }
  function paintBar(){
    const bar=$id('qaSelBar');
    if(!st.select){
      const a=document.createElement('button');a.type='button';a.textContent='조건 선택';a.title='지금 필터에 보이는 장비 중 분해 가능한 것을 모두 선택';
      a.onclick=()=>{st.select=true;st.picked.clear();visible().forEach(v=>{if(canBreak(v.it,v.s))st.picked.add(keyOf(v.s,v.i))});paintGear()};
      const b=document.createElement('button');b.type='button';b.textContent='직접 선택';b.title='장비를 눌러서 하나씩 선택';
      b.onclick=()=>{st.select=true;st.picked.clear();paintGear()};
      const lab=document.createElement('small');lab.textContent=visible().length+'개 · 일괄 분해';
      bar.className='';bar.replaceChildren(lab,a,b);return;
    }
    let n=0,sTot=0,mTot=0;
    for(const k of st.picked){const [s,i]=k.split(':').map(Number);const it=gearChoices(s)[i];if(!it||!canBreak(it,s))continue;n++;const r=reward(it);sTot+=r.stones;mTot+=r.mats}
    const info=document.createElement('span');info.className='qaSelInfo';
    info.textContent=n?n+'개 선택 · 강화석 +'+sTot+' · 제작 재료 +'+mTot:'분해할 장비를 누르세요';
    const all=document.createElement('button');all.type='button';all.textContent='조건 전체';
    all.onclick=()=>{visible().forEach(v=>{if(canBreak(v.it,v.s))st.picked.add(keyOf(v.s,v.i))});paintGear()};
    const go=document.createElement('button');go.type='button';go.className='gold';go.textContent='분해';go.disabled=!n;go.onclick=confirmBreak;
    const no=document.createElement('button');no.type='button';no.textContent='취소';no.onclick=()=>{endSelect();paintGear()};
    bar.className='on';bar.replaceChildren(info,all,go,no);
  }
  function prune(){for(const k of [...st.picked]){const [s,i]=k.split(':').map(Number);const it=gearChoices(s)[i];if(!it||!canBreak(it,s)||!passes(it)||(st.tab!=='all'&&String(s)!==st.tab))st.picked.delete(k)}}
  function endSelect(){st.select=false;st.picked.clear()}
  function confirmBreak(){
    const list=[...st.picked].map(k=>{const [s,i]=k.split(':').map(Number);return {s,it:gearChoices(s)[i]}}).filter(v=>v.it&&canBreak(v.it,v.s));
    if(!list.length)return;
    let sTot=0,mTot=0;const g=new Array(6).fill(0);list.forEach(({it})=>{const r=reward(it);sTot+=r.stones;mTot+=r.mats;g[it.grade]++});
    const wrap=document.createElement('div');wrap.className='qaBulk';
    const p=document.createElement('p');p.textContent=list.length+'개를 분해합니다.';
    const ul=document.createElement('p');ul.className='qaBulkGrades';
    g.forEach((c,gr)=>{if(!c)return;const s=document.createElement('span');s.style.color=qaGradeColors[gr];s.textContent=gradeNames[gr]+' '+c;ul.append(s)});
    const sum=document.createElement('p');sum.className='qaBulkSum';sum.textContent='획득: 강화석 +'+sTot+' · 제작 재료 +'+mTot;
    const ok=document.createElement('button');ok.className='gold';ok.type='button';ok.textContent='분해 확인';
    ok.onclick=()=>{
      ok.disabled=true; // 두 번 누름 방지
      if(window.QA_GEAR_LIVE){gearPick=-1;endSelect();$id('modal').close();window.QA_GEAR_LIVE.breakMany(list.map(v=>v.it.id));return} // 통합 빌드: 라이브 분해
      let n=0,a=0,b=0;
      for(const {s,it} of list){if(!canBreak(it,s))continue;const r=reward(it);it.removed=true;a+=r.stones;b+=r.mats;n++}
      qaGearStones+=a;qaGearMats+=b;gearPick=-1;endSelect();$id('modal').close();paintGear();
      $id('gearNotice').textContent='일괄 분해 '+n+'개 · 강화석 +'+a+' · 제작 재료 +'+b+' (QA)';
    };
    wrap.append(p,ul,sum,ok);open('일괄 분해 · '+roster[chosen][0],wrap);
  }

  /* 보유 장비 목록(필터 반영) */
  function paintBag(){
    const eq=gearState();
    const tiles=visible().map(({it,s,i})=>{
      const b=document.createElement('button');b.type='button';
      const picked=st.picked.has(keyOf(s,i)),breakable=canBreak(it,s);
      b.className='gearTile'+(!st.select&&s===gearSlotIndex&&i===gearPick?' selected':'')+(st.select?(picked?' qaPicked':'')+(breakable?'':' qaNoPick'):'');
      b.style.setProperty('--rarity',qaGradeColors[it.grade]);
      b.setAttribute('aria-label',gradeNames[it.grade]+' '+it.name+' +'+it.lv);if(st.select)b.setAttribute('aria-pressed',String(picked));
      const lv=document.createElement('span');lv.className='gearLv';lv.textContent='+'+it.lv;
      const gr=document.createElement('b');gr.textContent=gradeNames[it.grade];
      const name=document.createElement('small');name.textContent=it.name;
      const mark=document.createElement('span');mark.className='gearMark';mark.textContent=(it.locked?'🔒':'')+(eq[s]===i?' E':'');
      const L=it.name.length;if(L>9)name.className='qaXs';else if(L>6)name.className='qaSm';b.title=gradeNames[it.grade]+' · '+it.name+' +'+it.lv;b.append(gearItemArt(it),lv,name,mark);
      b.onclick=()=>{
        if(st.select){if(!breakable){$id('gearNotice').textContent='잠금·착용 중·레이드 장비는 분해할 수 없습니다.';return}
          const k=keyOf(s,i);st.picked.has(k)?st.picked.delete(k):st.picked.add(k);paintGear();return}
        gearSlotIndex=s;gearPick=i;paintGear()};
      return b});
    if(!tiles.length){const e=document.createElement('p');e.className='qaBagEmpty';e.textContent='조건에 맞는 장비가 없습니다.';tiles.push(e)}
    $id('gearBag').replaceChildren(...tiles);
    paintBar();
  }

  /* 장비 비교 하단 버튼: 착용 중이면 '해제' */
  function paintEquipBtn(){
    const b=$id('gearEquip'),it=gearChoices(gearSlotIndex)[gearPick];
    const on=!!it&&!it.removed&&gearState()[gearSlotIndex]===gearPick;
    b.textContent=on?'해제':'착용';b.classList.toggle('qaUnequip',on);b.classList.toggle('gold',!on);if(on)b.disabled=false;
  }

  /* 5) 캐릭터 얼굴 목록 */
  const face=v=>v[2]||'assets/characters/'+v[1]+'-portrait-001.png';
  function paintFaces(){
    const col=$id('gearPage');if(!col)return;
    let wrap=$id('qaGearFaces');
    if(!wrap){
      wrap=document.createElement('div');wrap.id='qaGearFaces';
      const list=document.createElement('div');list.className='qaFaceList';list.setAttribute('aria-label','캐릭터 선택');
      wrap.append(list);col.append(wrap);
    }
    const list=wrap.querySelector('.qaFaceList');
    list.replaceChildren(...roster.flatMap((v,i)=>{if(!qaOwned(i))return [];
      const b=document.createElement('button');b.type='button';b.className='qaFace';b.title=v[0];
      b.setAttribute('aria-pressed',String(i===chosen));b.setAttribute('aria-label',v[0]);
      const img=document.createElement('img');img.alt='';img.src=face(v);img.onerror=()=>img.style.visibility='hidden';
      const t=document.createElement('span');t.textContent=v[0];b.append(img,t);
      const eq=(demoEquip[i]||[]).filter(x=>x>=0).length;
      if(eq){const n=document.createElement('i');n.textContent=eq;n.title='착용 '+eq+'부위';b.append(n)}
      b.onclick=()=>{if(chosen===i)return;chosen=i;gearPick=-1;endSelect();paintGear()};
      return [b]}));
  }


  /* 6) 장비 정보 패널(선택한 장비) */
  const METRIC=['공격력','최대 체력','이동속도','쿨타임 감소'];
  const OPT={atk:'공격력',hp:'최대 체력',speed:'이동속도',cdr:'쿨타임 감소',crit:'치명타 확률',def:'피해 감소',reload:'공격 충전 속도',ult:'궁극기 충전량',petHp:'소환수 체력',petAtk:'소환수 공격력',petAspd:'소환수 공격 속도'};
  const fmt=v=>Math.round(v*100)/100;
  function paintInfo(){
    const box=$id('gearCompare'),it=gearChoices(gearSlotIndex)[gearPick];
    box.classList.add('qaInfoPanel');box.style.removeProperty('--rarity');
    if(!it||it.removed){const e=document.createElement('p');e.className='qaInfoEmpty';e.textContent='보유 장비를 선택하세요.';box.replaceChildren(e);return}
    const color=qaGradeColors[it.grade];box.style.setProperty('--rarity',color);
    const eqIdx=gearState()[gearSlotIndex],cur=gearChoices(gearSlotIndex)[eqIdx],isEq=eqIdx===gearPick;
    const head=document.createElement('div');head.className='qaInfoHead';
    const art=gearItemArt(it);art.classList.add('qaInfoArt');
    const ttl=document.createElement('div');
    const nm=document.createElement('b');nm.textContent=it.name+(it.owner!=null&&roster[it.owner]?' · '+roster[it.owner][0]+' 전용':'')+' +'+it.lv;
    const tag=document.createElement('small');tag.textContent=gradeNames[it.grade]+' · '+(it.kind||'공용')+(isEq?' · 착용 중':'')+(it.locked?' · 잠금':'');
    ttl.append(nm,tag);head.append(art,ttl);
    const rows=document.createElement('dl');rows.className='qaInfoRows';
    const row=(k,v,cls)=>{const dt=document.createElement('dt');dt.textContent=k;const dd=document.createElement('dd');dd.textContent=v;if(cls)dd.className=cls;rows.append(dt,dd)};
    const mine=qaGearStat(it,gearSlotIndex),now=qaGearStat(cur,gearSlotIndex),d=fmt(mine-now);
    row(METRIC[gearSlotIndex],'+'+fmt(mine)+'%');
    if(!isEq)row('착용 중 대비',(d>=0?'+':'')+d+'%p',d>0?'up':d<0?'down':'');
    if(it.actual){for(const o of [...(Array.isArray(it.options)?it.options:[]),...Object.entries(it.milestones||{}).filter(([lv])=>it.lv>=Number(lv)).map(([,o])=>o)]){if(o&&Number.isFinite(o.value))row(OPT[o.key]||o.key,'+'+fmt(o.value*100)+'%')}}
    const parts=[head,rows];
    if(it.owner!=null&&roster[it.owner]){
      const ex=document.createElement('div');ex.className='qaInfoEx';
      const im=document.createElement('img');im.alt='';im.src=roster[it.owner][2]||'assets/characters/'+roster[it.owner][1]+'-portrait-001.png';
      const tx=document.createElement('div');const a=document.createElement('small');a.textContent='전용 고유 효과';
      const b=document.createElement('b');b.textContent=roster[it.owner][0]+' 착용 시 주 능력치 +10%';tx.append(a,b);ex.append(im,tx);parts.push(ex);
    }
    const up=document.createElement('p');up.className='qaInfoUp';
    up.textContent=it.lv>=10?'최대 강화 완료':'다음 강화 +'+(it.lv+1)+' · 성공 '+qaRate[it.lv]+'% · '+qaGoldCost[it.lv].toLocaleString()+'G · 강화석 '+qaStoneCost[it.lv]+(it.lv>=6?' · 실패 시 단계 하락':'');
    parts.push(up);box.replaceChildren(...parts);
  }

  /* 7) 레이드 장비 제작 (라이브 규칙: 부위 선택 · 양말 100 / 제작 재료 40 / 3,000G · 공용 60% / 전용 40%) */
  const COST={shards:100,mats:40,gold:3000};
  const RAID_FILE=['raid-drumstick','raid-hoodie','raid-slippers','raid-clock'];
  let craftSlot=0,crafting=false;
  function paintView(){
    const v=$id('qaGearView');
    v.replaceChildren(...[['bag','장비 관리'],['craft','레이드 제작']].map(([k,t])=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','tab');
      b.setAttribute('aria-selected',String(st.view===k));b.textContent=t;b.onclick=()=>{if(st.view===k)return;st.view=k;endSelect();paintGear()};return b}));
    $id('gearPage').classList.toggle('qaCraftMode',st.view==='craft');
  }
  const enough=()=>qaShards>=COST.shards&&qaGearMats>=COST.mats&&qaGearGold>=COST.gold;
  function paintCraft(){
    if(st.view!=='craft')return;
    const list=$id('qaCraft');
    const h=document.createElement('p');h.className='qaCraftHead';h.textContent='레이드 장비 제작 · 부위를 고르세요';
    const grid=document.createElement('div');grid.className='qaCraftGrid';
    grid.append(...qaRaidNames.map((n,i)=>{const b=document.createElement('button');b.type='button';b.className='qaCraftCard'+(i===craftSlot?' selected':'');
      const im=document.createElement('span');im.className='qaCraftArt';im.style.backgroundImage='url(qa-assets/'+RAID_FILE[i]+'.png)';
      const k=document.createElement('small');k.textContent=gearKinds[i];const nm=document.createElement('b');nm.textContent=n;
      const r=document.createElement('em');r.textContent='공용 60% · 전용 40%';
      b.append(im,k,nm,r);b.onclick=()=>{craftSlot=i;paintGear()};return b}));
    list.replaceChildren(h,grid);
    // 오른쪽: 제작 정보
    const info=$id('qaCraftInfo');info.style.setProperty('--rarity',qaGradeColors[5]);
    const head=document.createElement('div');head.className='qaInfoHead';
    const art=document.createElement('span');art.className='itemArt qaImgArt qaInfoArt';art.style.backgroundImage='url(qa-assets/'+RAID_FILE[craftSlot]+'.png)';
    const ttl=document.createElement('div');const nm=document.createElement('b');nm.textContent=qaRaidNames[craftSlot];
    const tag=document.createElement('small');tag.textContent=gradeNames[5]+' · '+gearKinds[craftSlot];ttl.append(nm,tag);head.append(art,ttl);
    const rows=document.createElement('dl');rows.className='qaInfoRows';
    const row=(k,v,cls)=>{const dt=document.createElement('dt');dt.textContent=k;const dd=document.createElement('dd');dd.textContent=v;if(cls)dd.className=cls;rows.append(dt,dd)};
    row(METRIC[craftSlot],'+'+qaBase[5][craftSlot]+'% (+0 기준)');row('결과','공용 60% · 캐릭터 전용 40%');
    const cost=document.createElement('div');cost.className='qaCost';
    for(const [k,label,have,need] of [['shards','지찬의 냄새나는 양말',qaShards,COST.shards],['mats','제작 재료',qaGearMats,COST.mats],['gold','골드',qaGearGold,COST.gold]]){
      const c=document.createElement('span');c.className=have>=need?'ok':'short';
      const im=document.createElement('img');im.alt='';im.src='qa-assets/'+({shards:'cur-sock',mats:'cur-material',gold:'cur-gold'})[k]+'.png';
      const tx=document.createElement('span');tx.textContent=label;const n=document.createElement('b');n.textContent=have.toLocaleString()+' / '+need.toLocaleString();
      c.append(im,tx,n);cost.append(c)}
    const go=document.createElement('button');go.type='button';go.className='gold qaCraftGo';go.textContent=enough()?'제작':'재료 부족';go.disabled=!enough()||crafting;
    go.onclick=()=>{
      if(crafting||!enough())return;crafting=true;go.disabled=true; // 두 번 누름 방지
      try{
        let it;
        if(window.QA_GEAR_LIVE){it=window.QA_GEAR_LIVE.craft(craftSlot);if(!it){open('레이드 제작','제작하지 못했어요. 재료를 확인해 주세요.');return}} // 통합 빌드: 라이브 제작
        else{qaShards-=COST.shards;qaGearMats-=COST.mats;qaGearGold-=COST.gold;it=qaDrawItem(5,craftSlot,.4);it.raidCraftVersion=2;qaRewardGrant({item:it})}
        const wrap=document.createElement('div');wrap.className='qaCraftDone';wrap.style.setProperty('--rarity',qaGradeColors[5]);
        const a=gearItemArt(it);a.classList.add('qaInfoArt');const b=document.createElement('b');b.textContent=it.name;
        const s=document.createElement('small');s.textContent=gradeNames[5]+' · '+it.kind+(it.owner!=null&&it.owner!==chosen?' → '+roster[it.owner][0]+' 보관함':'');
        wrap.append(a,b,s);open('제작 완료',wrap);
        $id('gearNotice').textContent='제작 완료 · '+it.name+' ('+it.kind+')';
      }finally{crafting=false;paintGear()}
    };
    const note=document.createElement('small');note.className='qaCraftNote';note.textContent='전용이 나오면 그 캐릭터 보관함으로 들어갑니다. QA 메모리에만 적용.';
    info.replaceChildren(head,rows,cost,go,note);
  }
  const origPaint=paintGear;
  paintGear=function(){
    if(st.tab!=='all')gearSlotIndex=Number(st.tab);
    const r=origPaint.apply(this,arguments);
    try{build();if(st.select)prune();paintView();paintTabs();paintBag();paintEquipBtn();paintInfo();paintCraft();paintFaces()}catch(e){console.error(e)}
    return r};
  const origOpen=openGear;
  openGear=function(slot){st.view='bag';st.tab=arguments.length&&slot!=null?String(slot):'all';endSelect();return origOpen.apply(this,arguments)};
})();
