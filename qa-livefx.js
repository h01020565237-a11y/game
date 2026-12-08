/* 라이브 화면 + 새 UI 그림·연출만 붙이기 (qa/index-live-fx.html 전용)
   1) 장비 그림: 라이브의 선 아이콘(sgArt) 대신 새 UI 장비 그림 (무기·방어구·신발 묶음 그림 / 장신구·레이드 장비 그림 파일)
   2) 보상 연출: 어달밤 주문 = 룰렛, 레이드 무기 확정 보상(이벤트 최종 보상 · 레이드 제작) = 확정 룰렛
      보상 결정·지급·저장은 라이브가 먼저 끝냄 → 이 파일은 그 결과를 읽어서 보여 주기만 함 (중간에 닫아도 보상은 그대로, 두 번 지급 없음)
   저장 데이터·확률·능력치는 건드리지 않음. 룰렛의 다른 칸들은 화면용 가짜 칸(저장 안 됨). */
(function(){
  'use strict';
  if(typeof sgArt!=='function'||typeof seasonData==='undefined')return;
  const A='qa-assets/';
  const RAID=['raid-drumstick','raid-hoodie','raid-slippers','raid-clock'];
  // 캐릭터 전용 무기 그림 번호(묶음 그림 4×4 칸) · 라이브 캐릭터 키 기준
  const EXW={suit:0,runner:1,support:2,fallen_support:3,jiyoung:4,gyeongchan:5,daegeon:6,soccer:7,octo:8,stripe:9};
  const ACC={suit:'acc-tiepin',summoner:'acc-lightning',support:'acc-heart',runner:'acc-glove',octo:'acc-octopus',stripe:'acc-wristband',
    bear:'acc-paw',soccer:'acc-soccer',fallen_support:'acc-corrupt',gyeongchan:'acc-medal',yungon:'acc-moon',daegeon:'acc-guard',jiyoung:'acc-hairpin'};
  const COLORS=()=>typeof SG_COLORS!=='undefined'?SG_COLORS:['#c9ced6','#6fd08c','#5aa9ff','#b57cff','#ffb43c','#ff5a5a'];
  const GRADES=()=>typeof SG_GRADES!=='undefined'?SG_GRADES:['일반','고급','희귀','영웅','전설','레이드'];

  /* ---------- 1) 장비 그림 ---------- */
  function artStyle(slot,grade,owner){
    if(grade===5)return "background-image:url('"+A+RAID[slot]+".png');background-size:contain";
    if(slot===3)return "background-image:url('"+A+(ACC[owner]||'acc-necklace')+".png');background-size:contain";
    const n=slot===0?(EXW[owner]??10):slot===1?12:14;
    return "background-image:url('"+A+"gear-atlas.webp');background-size:400% 400%;background-position:"+(n%4*100/3)+"% "+(Math.floor(n/4)*100/3)+"%";
  }
  function artHtml(slot,grade,it){
    const col=COLORS()[grade]||'#fff';
    return '<span class="fxArt" aria-hidden="true" style="'+artStyle(slot,grade,it&&it.weaponChar)+';--fx-glow:'+col+'"></span>';
  }
  window.FX_ITEM_ART=artHtml;
  sgArt=function(slot,grade,it){return artHtml(slot,grade,it)};
  // 장착 칸(무기·방어구·신발·장신구)에도 장착한 장비 그림
  if(typeof sgRender==='function'){
    const rs=sgRender;
    sgRender=function(){
      const r=rs.apply(this,arguments);
      try{const box=document.getElementById('sgSlots');if(box)[...box.children].forEach((b,i)=>{
        const it=seasonFind(seasonData.equip[sgChar]?.[i]),ico=b.querySelector('i');if(ico&&it)ico.innerHTML=artHtml(i,it.grade,it)})}catch(e){}
      return r};
  }
  [...RAID,...Object.values(ACC),'acc-necklace','gear-atlas'].forEach(f=>{const i=new Image();i.src=A+f+(f==='gear-atlas'?'.webp':'.png')});
  ['cur-gold','cur-stone'].forEach(f=>{const i=new Image();i.src=A+f+'.png'});

  /* ---------- 2) 보상 연출 ---------- */
  const css=document.createElement('style');
  css.textContent=`
  .fxArt{display:block;width:100%;height:100%;min-width:18px;min-height:18px;aspect-ratio:1;background-repeat:no-repeat;background-position:center;filter:drop-shadow(0 0 2px var(--fx-glow,#fff)) drop-shadow(0 2px 2px #0007)}
  #fxReel{position:absolute;inset:0;z-index:1300;display:grid;place-items:center;background:rgba(6,9,18,.78);container-type:size;pointer-events:auto;font-family:inherit}
  #fxReel[hidden]{display:none!important}
  #fxReel :is(p,b,small,span,button,div){line-height:1.3!important;letter-spacing:normal}#fxReel .fxTile span{line-height:1.12!important}#fxReel .fxCard>div{display:flex;flex-direction:column;align-items:flex-start;gap:3px;text-align:left}
  #fxReel .fxBox{position:relative;width:min(92cqw,150cqh);max-height:94cqh;box-sizing:border-box;padding:2.6cqh 3cqh 3cqh;border:1px solid #c99a58;border-radius:4px;
    background:linear-gradient(180deg,#1b2233,#0f1422 70%,#0b0f19);box-shadow:0 0 0 1px #05080f,0 12px 40px #000c;color:#f3e3bd;display:flex;flex-direction:column;align-items:center;gap:2cqh;overflow:hidden;isolation:isolate}
  #fxReel .fxBox::before{content:"";position:absolute;inset:6px;border:1px solid rgba(243,205,132,.35);border-radius:2px;pointer-events:none}
  #fxReel .fxTitle{display:block!important;margin:0;align-self:stretch;font-size:clamp(13px,4.6cqh,24px);color:#f3d58a;letter-spacing:.04em;padding-bottom:1.2cqh;background:linear-gradient(90deg,#f3cd84,rgba(184,138,78,.35) 60%,transparent) left bottom/100% 1px no-repeat}
  #fxReel .fxCap{margin:0;font-size:clamp(11px,3.6cqh,18px);font-weight:700;color:#e8dcc0;min-height:1.3em}
  #fxReel .fxWin{position:relative;width:100%;height:23cqh;min-height:64px;overflow:hidden;border-radius:3px;background:#070a12;box-shadow:inset 0 0 0 1px rgba(184,138,78,.5)}
  #fxReel .fxWin.charged{animation:fxCharge .7s ease-in-out infinite alternate}
  @keyframes fxCharge{to{box-shadow:inset 0 0 0 1px #ffd77a,0 0 22px rgba(255,205,90,.75)}}
  #fxReel .fxTrack{position:absolute;left:0;top:0;bottom:0;display:flex;align-items:center;gap:var(--gap);will-change:transform}
  #fxReel .fxTile{flex:none;width:var(--tw);height:calc(var(--tw) * 1.12);box-sizing:border-box;border:2px solid var(--c);border-radius:4px;background:linear-gradient(#1e2536,#121725);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:4px 3px}
  #fxReel .fxTile .fxArt,#fxReel .fxTile img{width:62%;height:auto;min-width:0;min-height:0}
  #fxReel .fxTile span{font-size:clamp(8px,2.3cqh,12px);line-height:1.1;text-align:center;color:#e6dcc7;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;word-break:keep-all}
  #fxReel .fxMarker{position:absolute;top:4px;bottom:4px;left:50%;width:var(--tw);transform:translateX(-50%);border:2px solid #ffe3a0;border-radius:5px;box-shadow:0 0 0 1px #05080f,0 0 14px rgba(255,214,120,.55);pointer-events:none}
  #fxReel .fxMarker::before,#fxReel .fxMarker::after{content:"";position:absolute;left:50%;transform:translateX(-50%);border:7px solid transparent}
  #fxReel .fxMarker::before{top:-4px;border-top-color:#ffe3a0}#fxReel .fxMarker::after{bottom:-4px;border-bottom-color:#ffe3a0}
  #fxReel .fxWin.won .fxMarker{border-color:var(--win);box-shadow:0 0 0 1px #05080f,0 0 22px var(--win)}
  #fxReel .fxFinal{position:relative;min-height:19cqh;display:grid;place-items:center;isolation:isolate}
  #fxReel .fxCard{display:flex;align-items:center;gap:2.4cqh;padding:1.4cqh 3cqh 1.4cqh 1.6cqh;border:2px solid var(--c);border-radius:4px;background:linear-gradient(#1e2536,#111622);box-shadow:0 0 18px color-mix(in srgb,var(--c) 45%,transparent);animation:fxPop .55s cubic-bezier(.2,1.6,.4,1) both}
  #fxReel .fxCard .fxArt,#fxReel .fxCard img{width:14cqh;height:14cqh;min-width:40px;min-height:40px;object-fit:contain}
  #fxReel .fxCard b{font-size:clamp(12px,4cqh,20px);color:var(--c)}
  #fxReel .fxCard small{display:block;font-size:clamp(10px,2.8cqh,14px);color:#c9bfa9;font-weight:400;margin-top:2px}
  @keyframes fxPop{0%{transform:scale(.3) rotate(-10deg);opacity:0}100%{transform:scale(1) rotate(0);opacity:1}}
  #fxReel .fxRays{position:absolute;left:50%;top:50%;width:46cqh;height:46cqh;margin:-23cqh 0 0 -23cqh;z-index:-1;border-radius:50%;pointer-events:none;
    background:repeating-conic-gradient(from 0deg,var(--c) 0 9deg,transparent 9deg 24deg);-webkit-mask:radial-gradient(circle,#000 18%,transparent 68%);mask:radial-gradient(circle,#000 18%,transparent 68%);opacity:.8;animation:fxSpin 6s linear infinite,fxIn .5s ease-out}
  @keyframes fxSpin{to{transform:rotate(360deg)}}@keyframes fxIn{from{transform:scale(.2);opacity:0}}
  #fxReel .fxBanner{position:absolute;left:50%;top:0;z-index:3;transform:translate(-50%,-100%);white-space:nowrap;pointer-events:none;font-size:clamp(12px,4cqh,20px);font-weight:800;color:#fff;
    padding:.3em .9em;border-radius:3px;background:var(--c);border:1px solid #0b1120;box-shadow:0 0 18px var(--c);text-shadow:0 1px 2px #0009;animation:fxBanner .6s cubic-bezier(.2,1.7,.4,1) both}
  @keyframes fxBanner{0%{transform:translate(-50%,-100%) scale(2.2);opacity:0}100%{transform:translate(-50%,-100%) scale(1);opacity:1}}
  #fxReel .fxFlash{position:absolute;inset:0;pointer-events:none;z-index:5;background:radial-gradient(circle at 50% 45%,#fff 0%,var(--c) 35%,transparent 75%);animation:fxFlash .9s ease-out forwards}
  @keyframes fxFlash{0%{opacity:0}12%{opacity:.9}100%{opacity:0}}
  #fxReel .fxShake{animation:fxShake .45s ease-in-out}
  @keyframes fxShake{0%,100%{translate:0 0}20%{translate:-6px 3px}40%{translate:5px -3px}60%{translate:-3px 2px}80%{translate:2px -1px}}
  #fxReel .fxBtns{display:flex;gap:2cqh;align-self:stretch;justify-content:center}
  #fxReel .fxBtns button{min-width:30%;min-height:max(32px,8cqh);padding:0 1.2em;border-radius:3px;border:1px solid #c99a58;background:linear-gradient(#262a33,#15171c);color:#f3e3bd;font:inherit;font-weight:700;font-size:clamp(11px,3.4cqh,17px);cursor:pointer}
  #fxReel .fxBtns button.gold{background:linear-gradient(#ffe7a0,#d49a2d);color:#38230b;border-color:#ffe3a0}
  #fxReel .fxBtns button[hidden]{display:none}
  #fxReel canvas.fxFw{position:absolute!important;inset:0!important;left:0!important;top:0!important;width:100%!important;height:100%!important;max-width:none!important;background:transparent!important;border:0!important;margin:0!important;padding:0!important;pointer-events:none!important;cursor:default!important;z-index:6}
  /* 영입 컷신(z 20)이 레이드 모드 화면(z 28)·랭킹(35) 뒤에 깔리던 문제: 컷신 재생 중엔 맨 위로 */
  body.csOpen #cutscene:not([hidden]){z-index:90!important}
  `;
  document.head.append(css);

  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pick=a=>a[Math.floor(Math.random()*a.length)];
  const ownerPool=()=>Object.keys(EXW).concat(['summoner','bear']);
  const shortName=r=>r.item?(r.item.grade===5&&typeof SG_RAID_NAMES!=='undefined'?SG_RAID_NAMES[r.item.slot]:GRADES()[r.item.grade]+' '+(typeof SG_SLOTS!=='undefined'?SG_SLOTS[r.item.slot]:'장비')):(r.cur==='gold'?'골드':'강화석')+' +'+Number(r.amount).toLocaleString();
  const fullName=r=>r.item?(typeof seasonName==='function'?seasonName(r.item):shortName(r)):shortName(r);
  const colorOf=r=>r.item?COLORS()[r.item.grade]:r.cur==='gold'?'#ffce68':'#7fd2ff';
  function artEl(r){
    if(r.item){const t=document.createElement('template');t.innerHTML=artHtml(r.item.slot,r.item.grade,r.item);return t.content.firstChild}
    const im=document.createElement('img');im.alt='';im.src=A+(r.cur==='gold'?'cur-gold':'cur-stone')+'.png';return im;
  }
  // 화면용 가짜 칸 (저장 안 함, 라이브 seasonItem 안 씀 → 장비 번호(seq) 안 늘어남)
  const fakeItem=(grade,ownerRate)=>({item:{slot:Math.floor(Math.random()*4),grade,weaponChar:Math.random()<ownerRate?pick(ownerPool()):undefined}});
  function menuTile(m){
    const k=typeof eoRoll==='function'?eoRoll(m):Math.floor(Math.random()*7);
    const amt=r=>r[0]+Math.floor(Math.random()*(r[1]-r[0]+1));
    if(k===0)return {cur:'gold',amount:amt(m.gold)};if(k===1)return {cur:'stones',amount:amt(m.stone)};
    return fakeItem(k-2,.25);
  }
  const raidTile=()=>fakeItem(5,.4);

  function fireworks(box,bursts,big){
    const cv=document.createElement('canvas');cv.className='fxFw';box.append(cv);
    const W=box.clientWidth,H=box.clientHeight,dpr=Math.min(2,devicePixelRatio||1);cv.width=W*dpr;cv.height=H*dpr;
    const x=cv.getContext('2d');x.scale(dpr,dpr);const P=[],t0=performance.now();
    bursts.forEach(b=>setTimeout(()=>{const n=big?80:55;for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,s=(big?3:2.2)+Math.random()*(big?4:3);
      P.push({x:b.x*W,y:b.y*H,vx:Math.cos(a)*s,vy:Math.sin(a)*s-(big?1.2:1.6),life:1,dec:.009+Math.random()*.012,c:b.colors[i%b.colors.length],r:big?2+Math.random()*2.4:1.5+Math.random()*2,sq:Math.random()<.45,rot:Math.random()*6})}},b.delay||0));
    const end=Math.max(...bursts.map(b=>b.delay||0))+2200;
    (function f(now){x.clearRect(0,0,W,H);
      for(const p of P){if(p.life<=0)continue;p.vy+=.07;p.vx*=.985;p.vy*=.985;p.x+=p.vx;p.y+=p.vy;p.life-=p.dec;p.rot+=.2;x.globalAlpha=Math.max(0,p.life);x.fillStyle=p.c;
        if(p.sq){x.save();x.translate(p.x,p.y);x.rotate(p.rot);x.fillRect(-p.r,-p.r*.5,p.r*2,p.r);x.restore()}else{x.beginPath();x.arc(p.x,p.y,p.r,0,7);x.fill()}}
      if(now-t0<end&&cv.isConnected)requestAnimationFrame(f);else cv.remove()})(t0);
  }

  let open=false;
  /* 룰렛: title 제목 · result 실제 지급된 결과 · tile 가짜 칸 만들기 · ticket 확정권(레이드) */
  function reel(title,result,tile,ticket){
    if(open)return;open=true;
    const host=document.getElementById('arena')||document.body;
    let ov=document.getElementById('fxReel');if(!ov){ov=document.createElement('div');ov.id='fxReel';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');host.append(ov)}
    ov.replaceChildren();ov.hidden=false;
    const grade=result.item?result.item.grade:-1,high=grade>=3,col=colorOf(result);
    const box=document.createElement('div');box.className='fxBox';box.style.setProperty('--c',col);
    const h=document.createElement('div');h.className='fxTitle';h.textContent=title;
    const cap=document.createElement('p');cap.className='fxCap';cap.textContent=high?'특별한 기운이 느껴진다…':ticket?'확정 보상 뽑는 중…':'보상 확인 중…';
    const win=document.createElement('div');win.className='fxWin'+(high&&!reduce?' charged':'');
    const track=document.createElement('div');track.className='fxTrack';
    const marker=document.createElement('div');marker.className='fxMarker';win.style.setProperty('--win',col);
    const STOP=46,N=54;
    for(let i=0;i<N;i++){const r=i===STOP?result:tile();const t=document.createElement('div');t.className='fxTile';t.style.setProperty('--c',colorOf(r));
      const s=document.createElement('span');s.textContent=shortName(r);t.append(artEl(r),s);track.append(t)}
    win.append(track,marker);
    const final=document.createElement('div');final.className='fxFinal';
    const btns=document.createElement('div');btns.className='fxBtns';
    const skip=document.createElement('button');skip.type='button';skip.textContent='건너뛰기';
    const ok=document.createElement('button');ok.type='button';ok.className='gold';ok.textContent='확인';ok.hidden=true;
    btns.append(skip,ok);box.append(h,cap,win,final,btns);ov.append(box);
    // 칸 크기: 창 높이에 맞춤
    const tw=Math.max(54,Math.min(96,win.clientHeight*.78/1.12)),gap=Math.round(tw*.12);
    win.style.setProperty('--tw',tw+'px');win.style.setProperty('--gap',gap+'px');
    const step=tw+gap,center=win.clientWidth/2-tw/2;
    const pos=p=>track.style.transform='translateX('+(center-p*step)+'px)';
    let raf=0,done=false;const t0=performance.now(),D1=2900,D2=430;
    function finish(){
      if(done)return;done=true;cancelAnimationFrame(raf);pos(STOP);
      win.classList.remove('charged');win.classList.add('won');cap.textContent='획득 완료!';cap.style.color=col;
      const card=document.createElement('div');card.className='fxCard';card.style.setProperty('--c',col);
      const tx=document.createElement('div');const b=document.createElement('b');b.textContent=fullName(result);tx.append(b);
      if(result.item){const sm=document.createElement('small');sm.textContent=GRADES()[result.item.grade]+' 등급 · +'+(result.item.lv||0)+' · 장비 관리에서 확인';tx.append(sm)}
      card.append(artEl(result),tx);final.append(card);
      skip.hidden=true;ok.hidden=false;ok.focus();
      if(reduce)return;
      const base=['#ffe39a','#ffd04a','#7fd2ff','#ff8fb8','#8ff0bd','#ffffff'];
      if(!high){fireworks(box,[{x:.5,y:.45,colors:base}],false);return}
      const fl=document.createElement('div');fl.className='fxFlash';box.append(fl);setTimeout(()=>fl.remove(),950);
      box.classList.add('fxShake');setTimeout(()=>box.classList.remove('fxShake'),500);
      const rays=document.createElement('div');rays.className='fxRays';final.append(rays);
      const ban=document.createElement('div');ban.className='fxBanner';ban.textContent=(grade>=5?'★ ':'')+GRADES()[grade]+' 등급 획득!'+(grade>=5?' ★':'');final.append(ban);
      const cols=[col,'#ffffff','#ffe39a',col];
      fireworks(box,[{x:.5,y:.45,colors:cols},{x:.2,y:.3,colors:cols,delay:250},{x:.8,y:.32,colors:cols,delay:450},{x:.5,y:.18,colors:cols,delay:700}]
        .concat(grade>=4?[{x:.3,y:.65,colors:cols,delay:900},{x:.7,y:.66,colors:cols,delay:1100}]:[]),true);
    }
    function frame(now){if(done)return;const d=now-t0;if(d>=D1+D2){finish();return}
      const p=d<D1?3+(STOP+.38-3)*(1-Math.pow(1-d/D1,3)):STOP+.38*(1-Math.pow((d-D1)/D2,2));pos(p);raf=requestAnimationFrame(frame)}
    skip.onclick=finish;
    ok.onclick=()=>{ov.hidden=true;ov.replaceChildren();open=false};
    pos(3);if(reduce)finish();else raf=requestAnimationFrame(frame);
  }
  window.FX_REEL=reel;

  const bagIds=()=>new Set((seasonData.bag||[]).map(x=>x&&x.id));
  const newItems=before=>(seasonData.bag||[]).filter(x=>x&&!before.has(x.id));

  /* 어달밤 주문: 라이브 eoPurchase가 지급·저장 → 결과를 룰렛으로 (라이브의 '주문 보상' 글 창은 닫음) */
  if(typeof eoPurchase==='function'){
    const orig=eoPurchase;
    eoPurchase=function(i){
      const m=typeof EO_MENU!=='undefined'?EO_MENU[i]:null;
      const before=bagIds(),g0=Number(seasonData.gold)||0,s0=Number(seasonData.stones)||0,n0=typeof eoCount==='function'?eoCount():seasonData.eodalOrders||0;
      const out=orig.apply(this,arguments);
      try{
        const n1=typeof eoCount==='function'?eoCount():seasonData.eodalOrders||0;
        if(m&&n1===n0+1){ // 실제로 주문이 저장됐을 때만
          const it=newItems(before)[0];
          const res=it?{item:it}:(Number(seasonData.stones)||0)>s0?{cur:'stones',amount:seasonData.stones-s0}:{cur:'gold',amount:(Number(seasonData.gold)||0)-g0+m.price};
          const em=document.getElementById('eoModal');if(em){em.hidden=true;em.dataset.grade=''}
          reel(m.name,res,()=>menuTile(m),false);
        }
      }catch(e){console.error('[livefx] eo',e)}
      return out;
    };
  }
  /* 레이드 장비 제작 (확정 레이드 장비) */
  if(typeof seasonCraft==='function'){
    const orig=seasonCraft;
    seasonCraft=function(){
      const out=orig.apply(this,arguments);
      try{if(out&&out.grade===5)reel('레이드 장비 제작',{item:out},raidTile,true)}catch(e){console.error('[livefx] craft',e)}
      return out;
    };
  }
  /* 이벤트 '레이드 무기 획득 대작전' 최종 보상 (확정 레이드 무기): 라이브 버튼이 지급한 뒤 새로 생긴 레이드 장비를 보여 줌 */
  document.addEventListener('click',e=>{
    const b=e.target.closest&&e.target.closest('#missionHubLive [data-act="raid"]');if(!b||b.disabled)return;
    const before=bagIds();
    setTimeout(()=>{try{const it=newItems(before).find(x=>x.grade===5);if(it)reel('레이드 무기 획득 대작전',{item:it},raidTile,true)}catch(err){console.error('[livefx] event',err)}},0);
  },true);
})();
