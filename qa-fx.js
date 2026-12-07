/* QA 애드온: 룰렛 당첨 연출
   - 보상 칸에 멈추면 항상 폭죽.
   - 영웅(3) 이상 등급이면: 화면 번쩍 + 회전 빛줄기 + 등급 배너 + 큰 폭죽 여러 발 + 흔들림.
   - 돌기 시작할 때 이미 '특별한 기운'(V22의 .charged)이면 대기 중 금빛 맥동.
   - 보상 결정·지급 로직은 건드리지 않음. 화면의 .reelWin 상태와 획득 카드 색만 읽음. 카툰 UI OFF면 동작 안 함. */
(function(){
  const on=()=>document.documentElement.classList.contains('toon');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const css=document.createElement('style');
  css.textContent=`
  .qaFxLayer{position:fixed;inset:0;pointer-events:none;z-index:50}
  .qaFxFlash{position:fixed;inset:0;pointer-events:none;z-index:49;background:radial-gradient(circle at 50% 45%,#fff 0%,var(--fx) 35%,transparent 75%);animation:qaFxFlash .9s ease-out forwards}
  @keyframes qaFxFlash{0%{opacity:0}12%{opacity:.95}100%{opacity:0}}
  .qaFxRays{position:absolute;left:50%;top:50%;width:260px;height:260px;margin:-130px 0 0 -130px;pointer-events:none;z-index:-1;border-radius:50%;
    background:repeating-conic-gradient(from 0deg,var(--fx) 0 9deg,transparent 9deg 24deg);
    -webkit-mask:radial-gradient(circle,#000 18%,transparent 68%);mask:radial-gradient(circle,#000 18%,transparent 68%);
    opacity:.85;animation:qaFxSpin 6s linear infinite,qaFxIn .5s ease-out}
  @keyframes qaFxSpin{to{transform:rotate(360deg)}}
  @keyframes qaFxIn{from{transform:scale(.2);opacity:0}}
  .rewardFinal{position:relative;isolation:isolate}
  .qaFxPop{animation:qaFxPop .55s cubic-bezier(.2,1.6,.4,1) both}
  @keyframes qaFxPop{0%{transform:scale(.3) rotate(-12deg)}100%{transform:scale(1) rotate(-1.5deg)}}
  .qaFxBanner{position:absolute;left:50%;top:-6px;z-index:3;transform:translate(-50%,-100%) rotate(-4deg);white-space:nowrap;pointer-events:none;
    font:22px/1 "Jua","Malgun Gothic",sans-serif;color:#fff;padding:6px 16px;border-radius:12px;background:var(--fx);border:3px solid #0b1120;
    text-shadow:-1px -1px 0 #0b1120,1px -1px 0 #0b1120,-1px 1px 0 #0b1120,1px 1px 0 #0b1120,1px 2px 0 #0b1120;
    box-shadow:3px 4px 0 #0b1120,0 0 22px var(--fx);animation:qaFxBanner .7s cubic-bezier(.2,1.7,.4,1) both}
  @keyframes qaFxBanner{0%{transform:translate(-50%,-100%) scale(2.6) rotate(-14deg);opacity:0}100%{transform:translate(-50%,-100%) scale(1) rotate(-4deg);opacity:1}}
  .qaFxShake{animation:qaFxShake .45s ease-in-out}
  @keyframes qaFxShake{0%,100%{translate:0 0}20%{translate:-7px 3px}40%{translate:6px -4px}60%{translate:-4px 2px}80%{translate:3px -1px}}
  html.toon dialog.qaFxCharging{animation:qaFxCharge .7s ease-in-out infinite alternate}
  @keyframes qaFxCharge{to{filter:drop-shadow(0 0 14px rgba(255,205,90,.85))}}
  `;
  document.head.append(css);

  // 간단한 입자 폭죽 (캔버스 1장, 끝나면 제거)
  function fireworks(host,bursts,big){
    const cv=document.createElement('canvas');cv.className='qaFxLayer';host.append(cv);
    const dpr=Math.min(2,devicePixelRatio||1),W=innerWidth,H=innerHeight;cv.width=W*dpr;cv.height=H*dpr;
    const x=cv.getContext('2d');x.scale(dpr,dpr);
    const P=[];let t0=performance.now();
    bursts.forEach(b=>setTimeout(()=>{const n=big?90:60;for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,s=(big?3.2:2.4)+Math.random()*(big?4.5:3);
      P.push({x:b.x,y:b.y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-(big?1.2:1.8),life:1,dec:.008+Math.random()*.012,c:b.colors[i%b.colors.length],
        r:big?2+Math.random()*2.6:1.6+Math.random()*2,sq:Math.random()<.45,rot:Math.random()*6})}},b.delay||0));
    const end=Math.max(...bursts.map(b=>b.delay||0))+2200;
    (function f(now){x.clearRect(0,0,W,H);
      for(const p of P){if(p.life<=0)continue;p.vy+=.07;p.vx*=.985;p.vy*=.985;p.x+=p.vx;p.y+=p.vy;p.life-=p.dec;p.rot+=.2;
        x.globalAlpha=Math.max(0,p.life);x.fillStyle=p.c;
        if(p.sq){x.save();x.translate(p.x,p.y);x.rotate(p.rot);x.fillRect(-p.r,-p.r*.5,p.r*2,p.r);x.restore()}
        else{x.beginPath();x.arc(p.x,p.y,p.r,0,7);x.fill()}}
      if(now-t0<end)requestAnimationFrame(f);else cv.remove()})(t0);
  }
  const gradeOf=card=>{const col=(card?.style.getPropertyValue('--reward-color')||'').trim().toLowerCase();
    try{return qaGradeColors.findIndex(c=>c.toLowerCase()===col)}catch(e){return -1}};

  function onWin(win){
    if(win.dataset.qaFx)return;win.dataset.qaFx='1';
    const dlg=win.closest('dialog')||document.body;dlg.classList.remove('qaFxCharging');
    if(!on())return;
    const final=dlg.querySelector('.rewardFinal');
    const go=()=>{
      const card=final&&final.querySelector('.rewardCard');
      const g=gradeOf(card),col=g>=0?qaGradeColors[g]:'#ffce68';
      const m=(win.querySelector('.reelMarker')||win).getBoundingClientRect();
      const cx=m.left+m.width/2,cy=m.top+m.height/2;
      const base=['#ffe39a','#ffd04a','#7fd2ff','#ff8fb8','#8ff0bd','#ffffff'];
      if(g<3||reduce){if(!reduce)fireworks(dlg,[{x:cx,y:cy,colors:base}],false);return}
      // 영웅 이상
      dlg.style.setProperty('--fx',col);
      const flash=document.createElement('div');flash.className='qaFxFlash';dlg.append(flash);setTimeout(()=>flash.remove(),950);
      // 흔들림은 dialog 안쪽 내용만 (dialog 자체에 transform을 주면 고정 위치 폭죽 레이어가 갇힘)
      const box=win.parentElement;box.classList.add('qaFxShake');setTimeout(()=>box.classList.remove('qaFxShake'),500);
      if(card){card.classList.add('qaFxPop');
        const rays=document.createElement('div');rays.className='qaFxRays';final.append(rays);
        const ban=document.createElement('div');ban.className='qaFxBanner';
        let gn='';try{gn=gradeNames[g]}catch(e){}
        ban.textContent=(g>=5?'★ ':'')+gn+' 등급 획득!'+(g>=5?' ★':'');final.append(ban);}
      const cols=[col,'#ffffff','#ffe39a',col];
      const W=innerWidth,H=innerHeight;
      fireworks(dlg,[{x:cx,y:cy,colors:cols},{x:W*.22,y:H*.28,colors:cols,delay:250},{x:W*.78,y:H*.3,colors:cols,delay:450},
        {x:W*.5,y:H*.18,colors:cols,delay:700}].concat(g>=4?[{x:W*.3,y:H*.6,colors:cols,delay:900},{x:W*.7,y:H*.62,colors:cols,delay:1100}]:[]),true);
    };
    // 획득 카드는 finish()에서 같은 틱에 붙으므로 한 프레임 뒤에 읽음
    requestAnimationFrame(go);
  }
  new MutationObserver(list=>{
    for(const m of list){
      if(m.type==='attributes'&&m.target.classList?.contains('reelWin')&&m.target.classList.contains('won'))onWin(m.target);
      if(m.type==='childList')m.addedNodes.forEach(n=>{if(n.nodeType!==1)return;
        const w=n.classList?.contains('reelWin')?n:n.querySelector?.('.reelWin');
        if(w&&w.classList.contains('charged')&&on()&&!reduce)(w.closest('dialog')||document.body).classList.add('qaFxCharging');});
    }
  }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
})();
