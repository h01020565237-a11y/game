window.ClassicFX35=(()=>{
const g=c;
let elapsed=0,singleRun=0,shots=[];
const shake=a=>{if(typeof enabled==='function'&&enabled('shake')){shakeAmp=Math.max(shakeT>0?shakeAmp:0,a);shakeT=shakeLife=.08;}};
// Track each confirmed hit separately. Only coalesce successive noncritical auxiliary numbers.
function pop(d,amount,aux=false){
 if(!(amount>0))return;
 const crit=!!d.crit35&&!aux;
 if(aux && d.lastAux35?.t>.72 && fx.includes(d.lastAux35)){
   d.lastAux35.v+=amount;return;
 }
 dmgArcPush(d,amount,crit);
 if(aux)d.lastAux35=fx[fx.length-1];
}
const DMG_ARC={grav:620,land:16,normal:16,crit:28};
function dmgArcPush(b,v,crit){
  b.dmgSide=-(b.dmgSide||-1);
  const y0=b.y-(b.headOff||(b===boss18?105:73))-2;
  fx.push({kind:"arc35",dmgArc:true,x:b.x+b.dmgSide*4,y:y0,y0,vx:b.dmgSide*(crit?62:48)*(.85+Math.random()*.3),vy:crit?-235:-190,t:1,age:0,v,crit,rot:(Math.random()-.5)*.6});
}
function dmgArcTick(f,dt){f.age+=dt;f.x+=f.vx*dt;f.vy+=DMG_ARC.grav*dt;f.y+=f.vy*dt;return !(f.vy>0&&f.y>=f.y0+DMG_ARC.land)&&f.age<3;}
function drawDmgArc(f){
  const t=f.age,pk=f.crit?1.45:1.25,sc=t<.07?.5+t/.07*(pk-.5):Math.max(1,pk-(t-.07)*3);
  const fade=f.vy>0?clamp(1-Math.max(0,f.y-f.y0+4)/20,0,1):1;
  g.save();g.translate(f.x,f.y);g.scale(sc,sc);g.globalAlpha=fade;g.textAlign="center";g.textBaseline="middle";g.lineJoin="round";
  if(f.crit){ // 별 풍선: 튀어나왔다가 살짝 줄고 천천히 회전
    const ss=t<.1?t/.1*1.2:Math.max(.9,1.2-(t-.1)*1.2),R0=24*ss,R1=13*ss;
    g.save();g.rotate(f.rot+t*1.5);g.beginPath();
    for(let i=0;i<20;i++){const a=i*Math.PI/10-Math.PI/2,r=i%2?R1:R0;g.lineTo(Math.cos(a)*r*1.25,Math.sin(a)*r);}
    g.closePath();g.fillStyle="rgba(255,240,170,.92)";g.fill();g.lineWidth=2.5;g.strokeStyle="#ff8a1c";g.stroke();g.restore();
  }
  const fs=f.crit?DMG_ARC.crit:DMG_ARC.normal;g.font="900 "+fs+"px sans-serif";
  g.lineWidth=f.crit?6:4;g.strokeStyle=f.crit?"#3b1300":"#2a070d";g.strokeText(f.v,0,0);
  if(f.crit){const gr=g.createLinearGradient(0,-fs/2,0,fs/2);gr.addColorStop(0,"#ffc443");gr.addColorStop(1,"#ff6a10");g.fillStyle=gr;}else g.fillStyle="#ff3b4b";
  g.fillText(f.v,0,0);
  g.restore();g.textBaseline="alphabetic";
}
const FFX={parts:[],streaks:[],frags:[],rings:[],pillars:[],ults:[],seq:[],sp:null,hue:278,max:700};
const ffxRnd=(a,b)=>a+Math.random()*(b-a);
const ffxC=(dh,s,l,a)=>`hsla(${FFX.hue+dh},${s}%,${l}%,${a})`;
function ffxMk(col,inner){const c=document.createElement("canvas");c.width=c.height=64;const x=c.getContext("2d"),gr=x.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,col(1));gr.addColorStop(inner,col(.55));gr.addColorStop(1,col(0));x.fillStyle=gr;x.fillRect(0,0,64,64);return c;}
function ffxSp(){return FFX.sp||(FFX.sp={smoke:ffxMk(a=>ffxC(0,55,15,a),.5),mid:ffxMk(a=>ffxC(0,95,58,a),.35),hi:ffxMk(a=>ffxC(15,100,76,a),.4),core:ffxMk(a=>ffxC(35,100,95,a),.5)});}
function ffxSpr(s,x,y,r,a){if(r<.3||a<=0)return;g.globalAlpha=Math.min(1,a);g.drawImage(s,x-r,y-r,r*2,r*2);}
function ffxFlame(x,y,vx,vy,r,life,f){if(FFX.parts.length<FFX.max)FFX.parts.push(Object.assign({x,y,vx,vy,r,life,max:life},f));}
function ffxAfter(t,fn){FFX.seq.push({t,fn,run:singleRun});}
function ffxBurst(x,y,n,s0,s1,r0,r1){for(let i=0;i<n;i++){const a=ffxRnd(0,6.283),s=ffxRnd(s0,s1);ffxFlame(x,y,Math.cos(a)*s,Math.sin(a)*s*.6-40,ffxRnd(r0,r1),ffxRnd(.25,.5));}}
function ffxSparks(x,y,n,sp){for(let i=0;i<n;i++){const a=ffxRnd(0,6.283),s=ffxRnd(.55,1)*sp;FFX.streaks.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s*.7,life:.22,max:.22});}}
function ffxRing(x,y,r0,r1,dur){FFX.rings.push({kind:"ground",x,y,r0,r1,t:0,dur});}
function ffxPop(x,y,s){FFX.rings.push({kind:"pop",x,y,s,t:0,dur:.15});}
function ffxShatter(x,y,hitIt){
  for(let k=0;k<7;k++){const a=ffxRnd(0,6.283),sp=ffxRnd(80,200);FFX.frags.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp*.6-120,a:ffxRnd(0,6.283),va:ffxRnd(-12,12),s:ffxRnd(3,6),life:ffxRnd(.4,.65),max:.65});}
  ffxSparks(x,y,6,300);ffxPop(x,y,.6);if(hitIt)ffxRing(x,y+12,8,40,.3);
  for(let k=0;k<10;k++)ffxFlame(x,y,ffxRnd(-80,80),ffxRnd(-90,20),ffxRnd(1.5,3),ffxRnd(.25,.5),{sp:1});
}
// 투사체 꼬리와 소멸: shots 정리 직전에 호출 (s.dead = 맞음/벽, s.left<=1 = 사거리 끝)
function ffxShots(dt){
  for(const s of shots){
    if(s.ffx){ // 기본 공격: 머리와 꼬리를 같은 불꽃 파티클로 → 경계 없이 이어진 혜성
      const by=s.y-20,r=9;
      for(let k=0,n=Math.max(1,Math.round(dt*300));k<n;k++){const b=Math.random();ffxFlame(s.x-s.vx*dt*b+ffxRnd(-2,2),by-s.vy*dt*b+ffxRnd(-2,2),-s.vx*ffxRnd(.03,.12)+ffxRnd(-12,12),-s.vy*ffxRnd(.03,.12)-ffxRnd(20,60),r*ffxRnd(.55,.95),ffxRnd(.25,.45));}
      for(let k=0;k<2;k++)ffxFlame(s.x+ffxRnd(-1.5,1.5),by+ffxRnd(-1.5,1.5),s.vx*.2,s.vy*.2,r*ffxRnd(.95,1.2),ffxRnd(.1,.16));
      if(s.dead){if(s.event?.ids?.length){ffxBurst(s.x,by,28,60,220,4,8);ffxSparks(s.x,by,14,420);ffxRing(s.x,s.y,10,60,.4);ffxPop(s.x,by,1);}else ffxBurst(s.x,by,12,30,110,3,6);}
    }else if(s.fallenShot){ // Q 고드름: 서리 반짝이, 맞거나 끝나면 산산조각
      const by=s.y-12;(s.ffxHist||(s.ffxHist=[])).push([s.x,by]);if(s.ffxHist.length>8)s.ffxHist.shift();
      for(let k=0;k<2;k++)ffxFlame(s.x+ffxRnd(-3,3),by+ffxRnd(-3,3),ffxRnd(-20,20),ffxRnd(-20,20),ffxRnd(1.5,2.8),ffxRnd(.2,.4),{sp:1});
      if(s.dead)ffxShatter(s.x,by,s.n>0);
    }
  }
}
// E: 첫 팡이 판정 순간, 0.18초 간격으로 두 번 더 (마지막이 가장 큼)
function ffxE(at){
  [[0,0],[-30,12],[28,8]].forEach(([a,b],i)=>{const x=at.x+a,y=at.y+b,k=i===2?1.25:1;
    if(!i){ffxDarkBurst(x,y,k,false);return;}
    ffxAfter(i*.18-.06,()=>FFX.rings.push({kind:"implode",x,y:y-16,t:0,dur:.06,s:k}));
    ffxAfter(i*.18,()=>ffxDarkBurst(x,y,k,true));});
}
function ffxDarkBurst(x,y,k,sh){const cy=y-16;
  for(let i=0;i<14;i++){const a=ffxRnd(0,6.283),sp=ffxRnd(40,120)*k;ffxFlame(x,cy,Math.cos(a)*sp,Math.sin(a)*sp*.6-20,ffxRnd(10,16)*k,ffxRnd(.5,.8),{sm:1});}
  ffxBurst(x,cy,Math.round(22*k),60,200*k,5*k,9*k);ffxSparks(x,cy,10,320*k);ffxPop(x,cy,1.2*k);ffxRing(x,y,10,70*k,.35);
  if(sh)shake(2);
}
// R: 선딜(0.55초) 동안 육망성 마법진이 그려지고, 판정 순간(tickFallenCast) 불기둥
function ffxTick(dt){
  for(let i=FFX.seq.length;i--;){const q=FFX.seq[i];if(!q)continue;if(q.run!==singleRun){FFX.seq.splice(i,1);continue;}if((q.t-=dt)<=0){FFX.seq.splice(i,1);q.fn();}}
  for(const pl of FFX.pillars){pl.t+=dt;if(pl.t<pl.dur*.7)for(let k=0;k<4;k++)ffxFlame(pl.x+ffxRnd(-8,8)*pl.s,pl.y-ffxRnd(0,6),ffxRnd(-20,20),-ffxRnd(380,560)*pl.s,ffxRnd(9,15)*pl.s,ffxRnd(.25,.4),{np:1});}
  FFX.pillars=FFX.pillars.filter(q=>q.t<q.dur);
  FFX.ults=FFX.ults.filter(u=>(u.t+=dt)<u.W+1.35);
  FFX.parts=FFX.parts.filter(q=>{q.life-=dt;if(q.life<=0)return false;q.x+=q.vx*dt;q.y+=q.vy*dt;if(!q.np){const dr=q.sm?2:3;q.vx*=1-dr*dt;q.vy=q.vy*(1-dr*dt)-(q.sp?15:70)*dt;}return true;});
  FFX.streaks=FFX.streaks.filter(q=>{q.life-=dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.vx*=1-6*dt;q.vy*=1-6*dt;return q.life>0;});
  FFX.frags=FFX.frags.filter(q=>{q.life-=dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.vy+=500*dt;q.a+=q.va*dt;return q.life>0;});
  FFX.rings=FFX.rings.filter(r=>(r.t+=dt)<r.dur);
}
function ffxDrawGround(){
  if(!FFX.ults.length&&!FFX.rings.length)return;
  ffxSp();g.save();
  g.globalCompositeOperation="lighter";
  for(const r of FFX.rings)if(r.kind==="ground"){const k=r.t/r.dur,R=r.r0+(r.r1-r.r0)*k;
    g.globalAlpha=1;g.beginPath();g.ellipse(r.x,r.y,Math.max(.1,R),Math.max(.1,R*.5),0,0,Math.PI*2);g.fillStyle=ffxC(0,90,55,.25*(1-k));g.fill();g.strokeStyle=ffxC(15,100,76,1-k);g.lineWidth=5*(1-k)+.5;g.stroke();}
  g.restore();
}
// 위 층: 불꽃(연기 하층 → 가산 발광), 불기둥, 파편, 스파크
function ffxDraw(){
  if(!FFX.parts.length&&!FFX.pillars.length&&!FFX.frags.length&&!FFX.streaks.length&&!FFX.rings.length)return;
  const SP=ffxSp();g.save();
  g.globalCompositeOperation="lighter";
  for(const pl of FFX.pillars){const k=pl.t/pl.dur,env=Math.sin(Math.min(1,k/.15)*Math.PI/2)*(1-Math.max(0,(k-.55)/.45)),s=pl.s,Hc=150*s*(.55+.45*Math.min(1,k/.2));
    g.save();g.translate(pl.x,pl.y);g.scale(1,.5);ffxSpr(SP.hi,0,0,30*s,env*.9);g.restore();
    g.save();g.translate(pl.x,pl.y-Hc/2);g.scale(1,Hc/(30*s));ffxSpr(SP.mid,0,0,15*s,env*.9);ffxSpr(SP.core,0,0,7*s,env);g.restore();}
  g.globalCompositeOperation="source-over";
  for(const r of FFX.rings)if(r.kind==="implode"){const k=r.t/r.dur;ffxSpr(SP.smoke,r.x,r.y,(30-20*k)*r.s,.95);}
  for(const q of FFX.parts){if(q.sp)continue;const k=q.life/q.max,r=q.r*(.4+.6*k);if(q.sm)ffxSpr(SP.smoke,q.x,q.y,q.r*(1+(1-k)*1.3)*1.5,.75*k);else ffxSpr(SP.smoke,q.x,q.y+1,r*1.5,.55*k);}
  g.globalCompositeOperation="lighter";
  for(const r of FFX.rings)if(r.kind==="implode"){const k=r.t/r.dur;ffxSpr(SP.mid,r.x,r.y,(36-20*k)*r.s,.5);}
  for(const q of FFX.parts){if(q.sp||q.sm)continue;const k=q.life/q.max;ffxSpr(SP.mid,q.x,q.y,q.r*(.4+.6*k)*1.3,.9*k);}
  for(const q of FFX.parts){if(q.sm)continue;const k=q.life/q.max;if(q.sp)ffxSpr(SP.hi,q.x,q.y,q.r*1.8,k);else if(k>.35)ffxSpr(SP.hi,q.x,q.y,q.r*(.4+.6*k)*.8,k);}
  for(const q of FFX.parts){if(q.sm)continue;const k=q.life/q.max;if(q.sp)ffxSpr(SP.core,q.x,q.y,q.r*.8,k);else if(k>.6)ffxSpr(SP.core,q.x,q.y,q.r*(.4+.6*k)*.42,1);}
  g.globalCompositeOperation="source-over";
  for(const f of FFX.frags){const k=f.life/f.max;g.save();g.translate(f.x,f.y);g.rotate(f.a);g.globalAlpha=Math.min(1,k*1.6);
    g.beginPath();g.moveTo(f.s,0);g.lineTo(-f.s*.6,-f.s*.5);g.lineTo(-f.s*.4,f.s*.5);g.closePath();g.fillStyle=ffxC(15,100,80,1);g.fill();g.strokeStyle=ffxC(0,60,22,.7);g.lineWidth=1;g.stroke();g.restore();}
  g.globalAlpha=1;g.globalCompositeOperation="lighter";g.lineCap="round";
  for(const s of FFX.streaks){const k=s.life/s.max;g.strokeStyle=ffxC(30,100,92,k);g.lineWidth=2.4*k+.4;g.beginPath();g.moveTo(s.x,s.y);g.lineTo(s.x-s.vx*.05,s.y-s.vy*.05);g.stroke();}
  for(const r of FFX.rings)if(r.kind==="pop"){const k=r.t/r.dur;ffxSpr(SP.core,r.x,r.y,(16+34*k)*r.s,1-k);ffxSpr(SP.mid,r.x,r.y,(30+40*k)*r.s,(1-k)*.8);}
  g.restore();
}
// 기본 공격 머리 (shots 그리기에서 호출)
function ffxDrawOrb(s){
  const SP=ffxSp(),by=s.y-20,r=9*(1+Math.sin(elapsed*50)*.06);
  g.save();g.fillStyle="rgba(0,0,0,.28)";g.beginPath();g.ellipse(s.x,s.y,r*1.2,r*.5,0,0,Math.PI*2);g.fill();
  g.globalCompositeOperation="lighter";g.save();g.translate(s.x,s.y);g.scale(1,.5);ffxSpr(SP.mid,0,0,r*5,.35);g.restore();
  g.globalCompositeOperation="source-over";ffxSpr(SP.smoke,s.x,by,r*2.2,.5);
  g.globalCompositeOperation="lighter";ffxSpr(SP.mid,s.x,by,r*3.2,.85);ffxSpr(SP.hi,s.x,by,r*1.6,1);ffxSpr(SP.core,s.x,by,r*.9,1);
  g.restore();
}
// Q 고드름 (shots 그리기에서 호출)
function ffxDrawIcicle(s){
  const SP=ffxSp(),by=s.y-12,L=24,Wd=L*.36,h=s.ffxHist||[];
  g.save();g.globalCompositeOperation="lighter";g.lineCap="round";
  for(let i=1;i<h.length;i++){const k=i/h.length;g.globalAlpha=1;g.strokeStyle=ffxC(20,100,80,.4*k);g.lineWidth=3*k;g.beginPath();g.moveTo(h[i-1][0],h[i-1][1]);g.lineTo(h[i][0],h[i][1]);g.stroke();}
  g.translate(s.x,by);g.rotate(Math.atan2(s.vy,s.vx));
  g.save();g.scale(1,.42);ffxSpr(SP.mid,-L*.1,0,L*1.5,.6);g.restore();
  g.globalCompositeOperation="source-over";g.globalAlpha=1;
  g.beginPath();g.moveTo(L,0);g.lineTo(-L*.1,-Wd);g.lineTo(-L*.5,-Wd*.55);g.lineTo(-L*.6,0);g.closePath();g.fillStyle=ffxC(15,100,82,1);g.fill();
  g.beginPath();g.moveTo(L,0);g.lineTo(-L*.6,0);g.lineTo(-L*.5,Wd*.55);g.lineTo(-L*.1,Wd);g.closePath();g.fillStyle=ffxC(0,85,52,1);g.fill();
  g.beginPath();g.moveTo(L,0);g.lineTo(-L*.1,-Wd);g.lineTo(-L*.5,-Wd*.55);g.lineTo(-L*.6,0);g.lineTo(-L*.5,Wd*.55);g.lineTo(-L*.1,Wd);g.closePath();
  g.strokeStyle=ffxC(0,60,20,.75);g.lineWidth=1.2;g.stroke();
  g.beginPath();g.moveTo(-L*.5,-1);g.lineTo(L*.92,0);g.strokeStyle=ffxC(35,100,97,.95);g.lineWidth=1.3;g.stroke();
  g.restore();
}
// ===== 동기 스킬 이펙트 (2026-12-06, 동기 이펙트 시안에서 이식) =====

function reset(){
 singleRun++;elapsed=0;shots=[];
 for(const k of ['parts','streaks','frags','rings','pillars','ults','seq'])FFX[k]=[];
}
function track(b,dt,speed){
 b.vx=b.dx*speed;b.vy=b.dy*speed;b.dead=b.left<=0;
 shots=[b];ffxShots(dt);shots=[];
}
function tick(dt){
 elapsed+=dt;ffxTick(dt);
 for(const f of fx)if(f.dmgArc&&!dmgArcTick(f,dt))f.t=0;
}
return {pop,reset,tick,track,draw:drawDmgArc,ground:ffxDrawGround,top:ffxDraw,orb:ffxDrawOrb,ice:ffxDrawIcicle,burst:ffxE};
})();
