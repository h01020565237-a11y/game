/* Shared simulation. All positions use world coordinates, time in seconds. */
const WaveUnits=(()=>{
 const cfg={range:320,active:5,interval:.55,radius:78,speed:6.28,touch:34,windup:.16,returnSpeed:1040,cooldown:2.5,turretLife:12,turretRest:6,
 /* 회전 표창 1회 피해 배율 (레벨 1~5, 진화). 2026-12-15: 0.48 고정 → 적 9명 기준 초당 피해를 이기어검·드론·포탑(Lv.5 약 100)과 비슷하게 */
 orbitMul:[.2,.19,.18,.14,.12],orbitEvo:.145,
 /* 교차 사격망(드론 진화): 2기라서 간격·피해를 따로 낮춘다 */
 evoGun:{cycle:1.35,dmg:.75},
 /* 연사 (2026-12-15): 한 발 피해(10+5×레벨)는 그대로, 발사 간격·탄속만 조절. cycle = 레벨별 한 묶음 간격(초), burst = 한 묶음 발수, gap = 묶음 안 간격 */
 gun:{5:{cycle:[.8,.68,1.05,.85,.68],burst:l=>l>=3?2:1,gap:.09,speed:950},19:{cycle:[.42,.37,.33,.28,.24],burst:()=>3,gap:.055,speed:1050}}};
 const tau=Math.PI*2,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
 const point=(a,r,q)=>({x:a.x+r*Math.cos(q),y:a.y+r*Math.sin(q)});
 const place=(u,b)=>{u.x=b.x;u.y=b.y};
 function fly(u,to,s){const d=dist(u,to);if(d<=s){place(u,to);return true}place(u,point(u,s,angle(u,to)));return false}
 function create(env){
 let units=[],effects=[],shots=[],time=0,p,foes,dt,lastSound=-1;
 const alive=d=>d&&d.hp>0&&!d.dead&&foes.includes(d);
 const clear=(a,b)=>!env.clear||env.clear(a,b);
 const nearby=(a,r)=>foes.filter(d=>d.hp>0&&!d.dead&&dist(a,d)<=r&&clear(a,d)).sort((x,y)=>dist(x,a)-dist(y,a));
 const fx=(type,a,color,r=.1,b=null,life=.3)=>{if(effects.length>=80)effects.shift();effects.push({type,x:a.x,y:a.y,color,r,b:b&&{x:b.x,y:b.y},life,age:0})};
 const hurt=(d,n,col,opts={})=>{if(alive(d))env.hit(d,n,col,opts)};
 let prevP=null,prior=new Map();function reset(){prevP=null;prior.clear();units=[];effects=[];shots=[];time=0;lastSound=-1}
 function sync(spec){
 const old=new Map(units.map(u=>[u.key,u])),next=[];
 for(const a of spec){if(![1,5,7,19].includes(a.k))continue;
 const k=a.k,count=k===1?(a.e?3:Math.min(3,a.l)):k===7?Math.min(3,1+Math.floor(a.l/2)):k===5&&a.e?2:1;
 for(let i=0;i<count;i++){
 const key=a.id+'@'+i;
 const u=old.get(key)||{key,i,x:p.x,y:p.y,phase:'idle',cd:i*.115,rot:0,age:0,contacts:new Map(),trail:[]};
 Object.assign(u,a,{count,n:18+10*a.l+(a.e?20:0),col:a.e?'#ffb440':k===7?'#c1efff':k===19?'#ffdc65':'#79e7ff'});
 next.push(u);
 }}
 units=next;shots=shots.filter(b=>units.includes(b.u));
 }
 function sword(u,home){
 if(u.phase==='idle'){
  place(u,home);u.rot=-1.1+.22*Math.sin(time*3+u.i);
  if(u.cd>0)return;
  if(!nearby(p,cfg.range).length)return;
  u.phase='seek';u.age=0;u.side=u.i%2?-1:1;u.next=time+u.i*.12;
 }
 if(u.age>=cfg.active-1e-8)u.phase='return';
 if(u.phase==='return'){
  u.target=null;u.rot=angle(u,home)+Math.PI;
  if(fly(u,home,cfg.returnSpeed*dt)){u.phase='idle';u.cd=cfg.cooldown;u.trail=[]}
  return
 }
 let d=u.target;
 if(!alive(d)||dist(p,d)>cfg.range+60||!clear(p,d)||!clear(u,d)){
  const ds=nearby(p,cfg.range).filter(v=>clear(u,v));
  d=u.target=ds.find(v=>!units.some(w=>w!==u&&w.target===v))||ds[0];
  u.phase='seek';
  if(!d){fly(u,home,930*dt);return}
 }
 if(u.phase==='seek'){
  if(dist(u,d)>42)u.facing=angle(u,d);
  else if(!Number.isFinite(u.facing))u.facing=angle(p,d);
  u.rot=u.facing;
  if(fly(u,point(d,30,u.facing+Math.PI),1080*dt)&&time>=u.next&&u.age+cfg.windup<cfg.active){
   u.phase='swing';u.swing=0;u.struck=false;u.side*=-1
  }
 }else if(u.phase==='swing'){
  if(dist(u,d)>75){u.phase='seek';return}
  u.swing+=dt;const q=Math.min(2,u.swing/cfg.windup);
  u.rot=u.facing+u.side*(q-1)*1.6;
  place(u,point(d,29,u.facing+Math.PI+u.side*(q-1)*.75));
  if(q>=1&&!u.struck){
   u.struck=true;fx('slash',{x:d.x,y:d.y-26},u.col,36,{x:u.facing,y:u.side},.24);
   if(time-lastSound>.045){env.slash?.();lastSound=time}
   hurt(d,Math.round(u.n*.43),u.col,u.e?{burn:3}:{});
   u.next=time+cfg.interval-cfg.windup;
  }
  if(q>=2)u.phase='seek'
 }
 }
 function orbit(u){
 const r=cfg.radius,a=time*cfg.speed+tau*u.i/u.count;
 const x0=prevP||p,da=prevP?dt*cfg.speed:0;
 place(u,point(p,r,a));u.rot=time*18;
 u.trail=Array.from({length:8},(_,i)=>point({x:p.x,y:p.y-14},r,a-(7-i)*.068));
 for(const [d,t] of u.contacts)if(time>=t||!alive(d))u.contacts.delete(d);
 const steps=Math.max(1,Math.ceil(da/.14));
 for(const d of foes){
  if(d.dead||d.hp<=0||u.contacts.has(d))continue;
  const old=prior.get(d)||d;
  if(dist(d,p)>r+cfg.touch+dist(x0,p)+dist(old,d))continue;
  let ax,ay;
  for(let i=0;i<=steps;i++){
   const f=i/steps,q=a-da*(1-f);
   const x=x0.x+(p.x-x0.x)*f+r*Math.cos(q)-old.x-(d.x-old.x)*f;
   const y=x0.y+(p.y-x0.y)*f+r*Math.sin(q)-old.y-(d.y-old.y)*f;
   if(i>0){
    const dx=x-ax,dy=y-ay,v=Math.min(1,Math.max(0,-(ax*dx+ay*dy)/(dx*dx+dy*dy||1)));
    if(Math.hypot(ax+dx*v,ay+dy*v)<=cfg.touch&&clear(p,d)){
     u.contacts.set(d,time+.55);env.sound?.('spin');hurt(d,Math.max(1,Math.round(u.n*(u.e?cfg.orbitEvo:cfg.orbitMul[u.l-1]))),u.col,u.e?{poison:2}:{});break
    }
   }
   ax=x;ay=y
  }
 }
 }
 function update(u){
 u.age+=dt;u.cd-=dt;
 if(u.k===1){
 const q=time*1.45+tau*u.i/u.count;
 return sword(u,{x:p.x+Math.cos(q)*63,y:p.y-33+Math.sin(q)*41})
 }
 if(u.k===7)return orbit(u);
 if(u.k===19){
 if(u.phase==='idle'){const site=[0,Math.PI,Math.PI/2,-Math.PI/2].map(q=>point(p,79,q)).find(v=>clear(p,v)&&(!env.place||env.place(v)));place(u,site||p);u.phase='placed';u.age=0;u.cd=0;fx('ring',u,u.col,45)}
 if(u.phase==='placed'&&u.age>=cfg.turretLife){u.phase='rest';u.age=0;fx('ring',u,u.col,35)}
 if(u.phase==='rest'){if(u.age>=cfg.turretRest)u.phase='idle';return}
 }else place(u,{x:p.x+(u.i?66:-66),y:p.y-64+Math.sin(time*4)*6});
 if(u.cd>0)return;
 const ds=nearby(u,u.k===19?300:320),d=ds[u.i]||ds[0];if(!d)return;
 const g=cfg.gun[u.k];if(!(u.left>0))u.left=g.burst(u.l);u.left--;
 u.flip=d.x<u.x;u.cd=Math.max(-dt,u.cd)+(u.left>0?g.gap:g.cycle[u.l-1]*(u.e?cfg.evoGun.cycle:1)-g.gap*(g.burst(u.l)-1));u.n=(10+u.l*5)*(u.e?cfg.evoGun.dmg:1)/(u.k===19?3:1);
 env.sound?.(u.k===19?'turret':'shot');shots.push({u,x:u.x+(u.k===19?(u.flip?-28:28):0),y:u.y-(u.k===19?31:15),d,n:u.n,life:1.1,bounce:u.e?1:0,seen:[]})
 }
 function tick(delta,owner,targets,spec){
 dt=delta;p=owner;foes=targets;time+=dt;sync(spec);
 effects=effects.filter(v=>(v.age+=dt)<v.life);
 units.forEach((u,i)=>{update(u,i);if(u.k===1&&u.phase!=='idle'){u.trail.push({x:u.x,y:u.y-(u.k===1?42:14)});if(u.trail.length>6)u.trail.shift()}});
 prevP={x:p.x,y:p.y};prior.clear();if(units.some(u=>u.k===7))for(const d of foes)prior.set(d,{x:d.x,y:d.y});
 shots=shots.filter(b=>{
 const {d,u}=b;if(!alive(d)||(b.life-=dt)<=0||!clear(b,d))return false;
 if(!fly(b,d,cfg.gun[u.k].speed*dt))return true;
 hurt(d,b.n,u.col);b.seen.push(d);fx('ring',d,u.col,26);
 if(b.bounce-->0){const other=nearby(d,140).find(v=>!b.seen.includes(v));if(other){b.d=other;b.n*=.6;return true}}
 return false
 });
 }
 function draw(c,imgs){
 if(!p)return;
 function path(a,b,col,w){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke()}
 function arc(x,y,r,col,w,start=0,end=tau){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.arc(x,y,r,start,end);c.stroke()}
 c.save();c.lineCap='round';c.imageSmoothingEnabled=true;
 for(const u of units){
 if(u.phase==='rest')continue;
 const {k,x,y}=u,im=imgs[k===1&&u.e?20:k===21?18:k===19?19:k>=10?k-1:k];
 if(!im?.width)continue;
 const z=(k===1?63:k===19?66:k===5?54:k===7?38:k===11?55:k===12?58:40)/Math.max(im.width,im.height);
 c.save();c.globalAlpha=.24;c.fillStyle='#19223e';c.beginPath();c.ellipse(x,y+5,17,5,0,0,tau);c.fill();c.restore();
 for(let j=1;j<u.trail.length;j++)path(u.trail[j-1],u.trail[j],u.e?'#ff9e4980':'#86edff91',j*1.3);
 c.save();c.translate(x,y-(k===19?26:k===1?42:14));c.rotate(u.rot);if(u.flip)c.scale(-1,1);
 if(u.e){c.shadowColor=k===7?'#84ff41':'#ffb441';c.shadowBlur=9}
 c.drawImage(im,-im.width*z/2,-im.height*z/2,im.width*z,im.height*z);c.restore();
 if(k===19){c.fillStyle='#182337';c.fillRect(x-25,y+9,50,5);c.fillStyle='#ffd257';c.fillRect(x-24,y+10,48*Math.max(0,1-u.age/cfg.turretLife),3)}
 }
 for(const b of shots){const tail=point(b,-30,angle(b,b.d));path(tail,b,b.u.col,5);path(tail,b,'#fff',2)}
 for(const v of effects){
 const t=v.age/v.life;c.save();c.globalAlpha=1-t;
 if(v.type==='beam'){path(v,v.b,v.color,v.r);path(v,v.b,'white',2)}
 else if(v.type==='slash'){let a=v.b.x-.45+.95*t*v.b.y;arc(v.x,v.y-16,v.r,v.color,10*(1-t),a-1,a+1.35);arc(v.x,v.y-16,v.r,'white',3,a-1,a+1.35)}
 else arc(v.x,v.y-12,v.r*(.2+.8*t),v.color,4*(1-t));
 c.restore()}
 c.restore()
 }
 return {tick,draw,reset,get units(){return units},get shots(){return shots}}
 }
 return {create,cfg}
})();