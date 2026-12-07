/* QA 애드온: 설정 = 옵션 아이콘 아래 툴팁형 패널 (QA 모드는 아이콘 3번 클릭 시 표시)
   - 사운드(배경음·효과음·음성, 전체 음소거, 효과음 테스트): V22 qaSettings 그대로 사용
   - AI 문의: 채팅형 팝업. QA 시안이라 실제 AI 대신 게임 데이터(QA 빌드 값)로 답하는 자주 묻는 질문 응답
   - QA 모드: 라이브의 QA 모드처럼 '모든 캐릭터 영입 상태로 보기'(저장 데이터는 안 바꿈) + 테스트 재화 지급(QA 메모리만)
   저장 데이터는 읽기만 하고 쓰지 않음. */
(function(){
  if(typeof showSettings!=='function'||typeof qaSettings==='undefined')return;
  const $id=id=>document.getElementById(id);
  const modal=$id('modal');
  let LH=null;try{LH=window.parent!==window&&window.parent.QAHost||null}catch{} // 통합 QA 빌드: 라이브 설정·계정·QA 모드로 연결
  const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
  function show(title,body,cls){
    $id('mt').textContent=title;$id('mb').replaceChildren(body);
    modal.classList.remove('qaSmall','qaChat');if(cls)modal.classList.add(...cls.split(' '));
    if(!modal.open)modal.showModal();
  }
  modal.addEventListener('close',()=>modal.classList.remove('qaSmall','qaChat'));

  /* QA 모드 상태 */
  const qa={on:false,saved:undefined};
  function setQaMode(on){
    if(LH){qa.on=LH.qa.set(on);if(window.QA_RELOAD)window.QA_RELOAD();if(window.QA_REPAINT)window.QA_REPAINT();return}
    if(on===qa.on)return;
    if(on){qa.saved=qaRecruit;qaRecruit=null}else{qaRecruit=qa.saved;qa.saved=undefined}
    qa.on=on;
  }
  window.qaModeOn=()=>qa.on;

  const applyGain=()=>{if(typeof master!=='undefined'&&master&&typeof ac!=='undefined'&&ac)master.gain.setTargetAtTime(qaSettings.muted?0:qaSettings.sfx/100*.32,ac.currentTime,.02)};

  /* 1) 설정 = 옵션 아이콘 바로 아래 뜨는 툴팁형 패널
        QA 모드는 숨김: 옵션 아이콘을 빠르게 3번 누르면 패널에 나타남(다시 3번이면 숨김). 이번 실행 동안만 기억. */
  let pop=null,unlocked=false,taps=[];
  const settingsBtn=()=>[...document.querySelectorAll('#lobby button')].find(b=>(b.getAttribute('aria-label')||b.textContent).trim()==='설정');
  function toast(msg){let t=$id('qaToast');if(!t){t=el('div');t.id='qaToast';t.setAttribute('role','status');document.body.append(t)}
    t.textContent=msg;t.classList.add('on');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('on'),1400)}
  function closePop(){if(pop){pop.remove();pop=null;const b=settingsBtn();if(b)b.setAttribute('aria-expanded','false')}}
  function place(){
    if(!pop)return;const b=settingsBtn(),r=b&&b.getBoundingClientRect();
    const W=innerWidth,H=innerHeight,top=r&&r.width?r.bottom+10:56,anchorX=r&&r.width?r.left+r.width/2:W-30;
    const w=Math.min(320,W-16);let left=Math.min(W-w-8,Math.max(8,anchorX-w+28));
    pop.style.cssText='top:'+top+'px;left:'+left+'px;width:'+w+'px;max-height:'+(H-top-8)+'px';
    pop.style.setProperty('--arrow',Math.max(14,Math.min(w-14,anchorX-left))+'px');
  }
  function buildPop(){
    const wrap=el('div','qaSet');
    const snd=el('section','qaSetSec');
    if(LH){const a=LH.audio.get();for(const k of ['bgm','sfx','voice'])qaSettings[k]=Math.round((a[k]??.5)*100);qaSettings.muted=!!a.muted;qa.on=LH.qa.on()}
    for(const [key,label] of [['bgm','배경음'],['sfx','효과음'],['voice','음성']]){
      const row=el('label','qaSetRow');const s=document.createElement('input');s.type='range';s.min=0;s.max=100;s.value=qaSettings[key];s.setAttribute('aria-label',label);
      const v=el('b',null,s.value+'%');s.oninput=()=>{qaSettings[key]=Number(s.value);v.textContent=s.value+'%';if(key==='sfx')applyGain();if(LH)LH.audio.set(key,Number(s.value)/100)};
      row.append(el('span',null,label),s,v);snd.append(row);
    }
    const sb=el('div','qaSetBtns');
    const mute=el('button',null,qaSettings.muted?'음소거 해제':'전체 음소거');mute.type='button';
    mute.onclick=()=>{qaSettings.muted=!qaSettings.muted;applyGain();if(LH)LH.audio.set('muted',qaSettings.muted);mute.textContent=qaSettings.muted?'음소거 해제':'전체 음소거'};
    const test=el('button',null,'효과음 테스트');test.type='button';test.onclick=()=>{if(LH){LH.audio.test();return}soundReady();applyGain();hit(true)};
    sb.append(mute,test);snd.append(sb);
    const ai=el('button','qaSetLink');ai.type='button';ai.append(el('span','qaSetIco','💬'),el('b',null,'AI 문의'),el('small',null,'게임 방법 · 장비 · 재화 질문'),el('i',null,'›'));
    ai.onclick=()=>{closePop();showAI()};
    const acct=el('button','qaSetLink');acct.type='button';acct.append(el('span','qaSetIco','👤'),el('b',null,'계정'),el('small',null,'닉네임 변경 · 저장 데이터 이전'),el('i',null,'›'));
    acct.onclick=()=>{closePop();showAccount()};
    wrap.append(snd,ai,acct);
    if(unlocked){
      const qs=el('section','qaSetSec qaModeSec');qs.append(el('h4',null,'QA 모드'));
      const sw=el('label','qaSwitch');const cb=document.createElement('input');cb.type='checkbox';cb.checked=qa.on;cb.setAttribute('role','switch');
      const txt=el('span');txt.append(el('b',null,'모든 캐릭터 영입 상태로 보기'),el('small',null,LH?'라이브 QA 모드 · 켜져 있는 동안 진행·보상이 저장되지 않습니다':'저장 데이터는 바꾸지 않습니다'));
      const stateText=()=>(qa.on?'켜짐':'꺼짐')+' · '+(typeof qaSnapshotMessage==='string'?qaSnapshotMessage:'');
      const state=el('p','qaSetState',stateText());
      sw.append(txt,cb,el('i','qaKnob'));cb.onchange=()=>{setQaMode(cb.checked);state.textContent=stateText()};
      const give=el('button',null,'테스트 재화 지급');give.type='button';give.title='골드 +10,000 · 강화석 +200 · 제작 재료 +200 · 양말 +300 (QA 메모리만)';
      give.onclick=()=>{qaGearGold+=10000;qaGearStones+=200;qaGearMats+=200;qaShards+=300;state.textContent=stateText()+' · 재화 지급됨';if(typeof paintGear==='function'&&typeof gearing!=='undefined'&&gearing)paintGear()};
      qs.append(sw);if(!LH)qs.append(give);qs.append(state);wrap.append(qs);
    }
    return wrap;
  }
  function openPop(){
    closePop();pop=el('div','qaSetPop');pop.id='qaSetPop';pop.setAttribute('role','dialog');pop.setAttribute('aria-label','설정');
    pop.append(buildPop());document.body.append(pop);place();
    const b=settingsBtn();if(b)b.setAttribute('aria-expanded','true');
  }
  showSettings=function(){
    const now=performance.now();taps=taps.filter(x=>now-x<1500);taps.push(now);
    if(taps.length>=3){taps=[];unlocked=!unlocked;toast(unlocked?'QA 모드 표시':'QA 모드 숨김');if(!unlocked&&qa.on)setQaMode(false);openPop();return}
    if(pop)closePop();else openPop();
  };
  document.addEventListener('pointerdown',e=>{if(!pop)return;const b=settingsBtn();if(pop.contains(e.target)||(b&&b.contains(e.target)))return;closePop()},true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&pop){closePop();const b=settingsBtn();if(b)b.focus()}});
  addEventListener('resize',place);
  // 로비를 떠나면 닫기
  new MutationObserver(()=>{if(pop){const b=settingsBtn();if(!b||!b.getClientRects().length)closePop()}}).observe(document.getElementById('app')||document.body,{attributes:true,attributeFilter:['class']});
  /* 계정: 닉네임 변경 · 계정·저장 데이터 이전 (라이브 설정에 있는 항목)
     QA 빌드는 저장 데이터를 쓰지 않음 → 닉네임은 QA 화면에만 반영, 가져오기는 QA 메모리로만 불러옴 */
  const SAVE_KEYS=['battlelab.season2.gear.v1','battlelab.single','battlelab.profile','battlelab.achv.v1'];
  const enc=s=>btoa(unescape(encodeURIComponent(s))),dec=s=>decodeURIComponent(escape(atob(s)));
  function showAccount(msg){
    if(LH)return liveAccount();
    const wrap=el('div','qaAcct');
    const back=el('button','qaAIBack','‹ 설정');back.type='button';back.onclick=()=>{modal.close();openPop()};
    const nick=el('section','qaSetSec');nick.append(el('h4',null,'닉네임'));
    const nf=el('form','qaAIForm');const ni=document.createElement('input');ni.type='text';ni.maxLength=12;ni.value=qaProfileName==='—'?'':qaProfileName;ni.placeholder='2~12자';ni.setAttribute('aria-label','닉네임');
    const nb=el('button','gold','변경');nb.type='submit';nf.append(ni,nb);
    nf.onsubmit=e=>{e.preventDefault();const v=ni.value.trim();if(v.length<2){showAccount('닉네임은 2자 이상이어야 합니다.');return}
      qaProfileName=v;showAccount('닉네임을 "'+v+'"(으)로 바꿨습니다. (QA 화면에만 반영)')};
    nick.append(nf);
    const tr=el('section','qaSetSec');tr.append(el('h4',null,'계정·저장 데이터 이전'));
    const ta=document.createElement('textarea');ta.rows=3;ta.className='qaCode';ta.setAttribute('aria-label','이전 코드');ta.placeholder='다른 기기에서 복사한 이전 코드를 붙여 넣으세요';
    const row=el('div','qaSetBtns');
    const ex=el('button',null,'이 기기 코드 만들기');ex.type='button';
    ex.onclick=()=>{const data={};for(const k of SAVE_KEYS){const v=localStorage.getItem(k);if(v!=null)data[k]=v}
      if(!data[SAVE_KEYS[0]]){showAccount('이 기기에 게임 저장 데이터가 없습니다.');return}
      ta.value='JY1.'+enc(JSON.stringify(data));ta.select();try{navigator.clipboard.writeText(ta.value)}catch{}stat.textContent='코드를 만들고 복사했습니다.'};
    const im=el('button','gold','코드로 불러오기');im.type='button';
    im.onclick=()=>{let data;try{const t=ta.value.trim();if(!t.startsWith('JY1.'))throw 0;data=JSON.parse(dec(t.slice(4)))}catch{stat.textContent='올바른 이전 코드가 아닙니다.';return}
      const orig=qaReadKey;qaReadKey=k=>{try{return JSON.parse(data[k]||'null')}catch{return null}};
      let ok=false;try{ok=qaImportSnapshot()!==false}finally{qaReadKey=orig}
      stat.textContent=ok?'불러왔습니다 · QA 메모리에만 적용 (이 기기 저장 데이터는 그대로)':qaSnapshotMessage};
    row.append(ex,im);
    const stat=el('p','qaSetState',msg||'');
    tr.append(ta,row,el('small',null,'QA 빌드는 저장 데이터를 바꾸지 않습니다. 불러온 내용은 이 창을 닫을 때까지만 유지됩니다.'));
    wrap.append(back,nick,tr,stat);
    show('계정',wrap,'qaSmall');
  }
  function liveAccount(){ // 라이브 닉네임 창 · 저장 데이터 이전 창을 그대로 띄움 (서버 등록·이전 코드는 라이브가 처리)
    const wrap=el('div','qaAcct');
    const back=el('button','qaAIBack','‹ 설정');back.type='button';back.onclick=()=>{modal.close();openPop()};
    const me=LH.rank.me();
    const nick=el('section','qaSetSec');nick.append(el('h4',null,'닉네임'),el('p','qaSetState',me.nickname?'현재: '+me.nickname:'아직 등록하지 않았어요. 등록해야 랭킹·월드 레이드에 참여할 수 있어요.'));
    const nb=el('button','gold',me.nickname?'닉네임 변경':'닉네임 등록');nb.type='button';nb.onclick=()=>{modal.close();LH.nick()};nick.append(nb);
    const tr=el('section','qaSetSec');tr.append(el('h4',null,'계정·저장 데이터 이전'),el('small',null,'다른 기기로 옮기거나 다른 기기의 저장 데이터를 불러옵니다.'));
    const tb=el('button',null,'저장 데이터 이전 열기');tb.type='button';tb.onclick=()=>{modal.close();LH.transfer()};tr.append(tb);
    wrap.append(back,nick,tr);show('계정',wrap,'qaSmall');
  }  /* 2) AI 문의 (QA 시안: 게임 데이터 기반 자동 응답) */
  const pct=v=>v+'%';
  const FAQ=[
    {k:['강화','성공률'],q:'강화 확률이 어떻게 돼?',a:()=>'강화 성공률은 +1 '+pct(qaRate[0])+'부터 한 단계마다 10%씩 내려가서 +10은 '+pct(qaRate[9])+'입니다. +7 이상으로 강화하다 실패하면 한 단계 떨어집니다. 비용은 +1 기준 '+qaGoldCost[0]+'G · 강화석 '+qaStoneCost[0]+'개, +10은 '+qaGoldCost[9].toLocaleString()+'G · 강화석 '+qaStoneCost[9]+'개입니다.'},
    {k:['분해','일괄'],q:'분해하면 뭘 얻어?',a:()=>'분해하면 강화석 (1 + 등급 + 강화 단계÷2)개와 제작 재료 (1 + 등급)개를 얻습니다. 등급은 일반 0 ~ 전설 4로 계산해요. 잠금·착용 중·레이드 장비는 분해할 수 없고, 보유 장비 위의 "조건 선택 / 직접 선택"으로 여러 개를 한 번에 분해할 수 있어요.'},
    {k:['레이드','제작','닭다리','후드','슬리퍼','알람'],q:'레이드 장비는 어떻게 만들어?',a:()=>'장비 관리 → "레이드 제작" 탭에서 부위를 고르고 지찬의 냄새나는 양말 100개 · 제작 재료 40개 · 3,000G로 만듭니다. 결과는 공용 60% · 캐릭터 전용 40%이고, 전용이 나오면 그 캐릭터 보관함으로 들어가요.'},
    {k:['양말','조각'],q:'양말은 어디서 얻어?',a:()=>'"지찬의 냄새나는 양말"은 지찬 레이드 보상으로 얻습니다. 레이드 장비 제작에 100개가 필요해요.'},
    {k:['어달밤','안주','특선','뽑기','룰렛'],q:'어달밤 확률 알려줘',a:()=>typeof eoMenus!=='undefined'?eoMenus.map(m=>m.name+'('+m.price.toLocaleString()+'G): '+rewardNames.map((n,i)=>m.weights[i]?n+' '+m.weights[i]+'%':'').filter(Boolean).join(', ')).join('\n'):'어달밤에서 "확률 보기"를 누르면 상품별 확률표를 볼 수 있어요.'},
    {k:['스토리','영입','해금','미션'],q:'캐릭터는 어떻게 영입해?',a:()=>'스토리 미션을 깨면 영입됩니다. 순서는 현곤 → 은숙 → 기섭 → 상훈 → 경수 → 정용 → 재한 → 경찬 → 대건이고, 앞 캐릭터를 영입해야 다음 미션이 열려요. 미션마다 출전 캐릭터가 정해져 있습니다. 윤곤은 어달밤 30회 주문, 지영은 월드 레이드 보상, 타락 은숙은 전투 중 비밀 조건으로 영입돼요.'},
    {k:['착용','장착','해제','장비'],q:'장비는 어떻게 바꿔?',a:()=>'장비 관리에서 아래 얼굴로 캐릭터를 고르고, 위 탭(전체·무기·방어구·신발·장신구)이나 필터로 장비를 찾아 누르세요. 오른쪽 장비 정보에서 "착용"을 누르면 끼고, 착용 중이면 "해제"로 바뀝니다.'},
    {k:['전용','고유'],q:'전용 장비는 뭐가 좋아?',a:()=>'캐릭터 전용 장비는 그 캐릭터가 착용하면 주 능력치가 10% 더 올라갑니다. 다른 캐릭터 보관함에는 들어가지 않아요.'}
  ];
  const FALLBACK='아직 답하기 어려운 질문이에요. (QA 시안 · 실제 AI 연결 전이라 정해진 질문에만 답합니다.)';
  function answer(q){
    const t=q.replace(/\s/g,'');let best=null,score=0;
    for(const f of FAQ){const s=f.k.filter(k=>t.includes(k)).length;if(s>score){score=s;best=f}}
    return best?best.a():FALLBACK;
  }
  const chatLog=[];
  function showAI(){
    const wrap=el('div','qaAI');
    const log=el('div','qaAILog');log.setAttribute('role','log');log.setAttribute('aria-live','polite');
    const add=(who,text)=>{const m=el('div','qaMsg '+who);m.append(el('p',null,text));log.append(m);log.scrollTop=log.scrollHeight};
    if(!chatLog.length)chatLog.push(['bot','안녕하세요! 주엽공고 도우미예요. 장비·강화·레이드·어달밤·스토리에 대해 물어보세요.']);
    chatLog.forEach(([w,t])=>add(w,t));
    const chips=el('div','qaAIChips');
    FAQ.slice(0,6).forEach(f=>{const c=el('button',null,f.q);c.type='button';c.onclick=()=>ask(f.q);chips.append(c)});
    const form=el('form','qaAIForm');const inp=document.createElement('input');inp.type='text';inp.placeholder='궁금한 걸 입력하세요';inp.maxLength=100;inp.setAttribute('aria-label','질문');
    const send=el('button','gold','보내기');send.type='submit';form.append(inp,send);
    form.onsubmit=e=>{e.preventDefault();const q=inp.value.trim();if(!q)return;inp.value='';ask(q)};
    function ask(q){chatLog.push(['me',q]);add('me',q);const a=answer(q);setTimeout(()=>{chatLog.push(['bot',a]);add('bot',a)},250)}
    const back=el('button','qaAIBack','‹ 설정');back.type='button';back.onclick=()=>{modal.close();openPop()};
    const note=el('small','qaAINote','QA 시안 · 실제 AI 연결 전이라 게임 데이터로 정해진 질문에만 답합니다.');
    wrap.append(back,log,chips,form,note);
    show('AI 문의',wrap,'qaSmall qaChat');
    setTimeout(()=>inp.focus(),50);
  }
})();
