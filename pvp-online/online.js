const $=id=>document.getElementById(id)
window.ctx=$('screen').getContext('2d')
window.fault=e=>{console.error(e);$('error').textContent=String(e)}
function frame(){
 return new Promise((ok,no)=>{
 let f=document.createElement('iframe');f.hidden=true;document.body.append(f)
 f.onload=()=>f.contentWindow.unit?ok(f.contentWindow.unit):no(Error('전투 엔진 로딩 실패'))
 f.srcdoc=template.replace("<meta charset=utf-8>","<meta charset=utf-8><base href='"+document.baseURI+"'>")
 })
}
window.authority=new URLSearchParams(location.search).get('authority')==='1';
window.first=frame()
window.onunhandledrejection=e=>fault(e.reason)
window.onerror=(m,u,l,c,e)=>fault(e||m)
let heroes,units=[],game,me,pick=0,side=0,settings={},running=false,camX=1300,camY=760,net=null,roster,peer=true,seq=0
const screenEl=$('screen'),menu=$('menu'),hud=$('hud'),g=ctx
const team=t=>t?'홍팀':'청팀',tag=t=>'<span style="color:'+colors[t]+'">'+team(t)+'</span>'
const msg=(title,body)=>{menu.hidden=false;menu.innerHTML='<article><b>JUYEOP TECH　 /　 3 VS 3</b><h2>'+title+'</h2>'+body+'</article>'}
function size(){
 let ratio=Math.min(devicePixelRatio||1,Math.sqrt(2400000/(innerWidth*innerHeight)))
 screenEl.width=Math.round(innerWidth*ratio);screenEl.height=Math.round(innerHeight*ratio)
}
size();onresize=size
function home24(){location.replace('/pvp-online/engine.html')}
let slot24='guest',sfx24=true
try{
 slot24=JSON.parse(localStorage.getItem('juyeop.live.slot.v1'))?.id||'guest'
 sfx24=JSON.parse(localStorage.getItem('juyeop.settings.v1.'+slot24))?.sound!==false
}catch{}
const roomKey24='juyeop.room.v1.'+slot24
let keys=new Set(),joy=[0,0],taps=[],held=false,stickId=null
function release(){keys.clear();joy=[0,0];taps=[];held=false;stickId=null;$('nub').style.transform=''}
onblur=release
onkeydown=e=>{if(!running)return;e.preventDefault();keys.add(e.key.toLowerCase());if(!e.repeat&&['q','e','r','shift'].includes(e.key.toLowerCase()))taps.push(e.key.toLowerCase())}
onkeyup=e=>keys.delete(e.key.toLowerCase())
function stick(e){
 if(e.pointerId!==stickId)return
 let r=$('stick').getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,l=Math.hypot(x,y),d=Math.max(l,r.width*.32)
 joy=l<5?[0,0]:[x/d,y/d];$('nub').style.transform='translate('+joy.map(v=>v*r.width*.32+'px').join(',')+')'
}
$('stick').onpointerdown=e=>{stickId=e.pointerId;e.currentTarget.setPointerCapture(stickId);stick(e)}
$('stick').onpointermove=stick
$('stick').onlostpointercapture=e=>{if(e.pointerId===stickId){stickId=null;joy=[0,0];$('nub').style.transform=''}}
$('dash').onpointerdown=()=>taps.push('shift')
for(let k of ['q','e','r']){
 let start=null,el=$(k)
 el.onpointerdown=e=>{start=e;el.setPointerCapture(e.pointerId)}
 el.onpointerup=e=>{if(start?.pointerId!==e.pointerId)return
 let x=e.clientX-start.clientX,y=e.clientY-start.clientY
 taps.push({k,drag:[x,y]});start=null}
 el.onpointercancel=()=>start=null
}
$('fire').onpointerdown=e=>{held=true;e.currentTarget.setPointerCapture(e.pointerId)}
$('fire').onlostpointercapture=()=>held=false
$('leave').onclick=()=>{if(confirm('대전을 나가시겠습니까?')){room?.leave();home24()}}
function input(){
 let t=taps.shift(),k=t?.k??t,key=(a,b)=>+(keys.has(a)||keys.has(b))
 return {x:key('d','arrowright')-key('a','arrowleft')+joy[0],y:key('s','arrowdown')-key('w','arrowup')+joy[1],fire:held||keys.has(' '),drag:t?.drag,skill:['q','e','r'].indexOf(k),dash:k==='shift'}
}
function info(a){
 const sums=new Map()
 if(a.dead)for(const h of a.recent){
  const key=h.name+' · '+h.source
  sums.set(key,(sums.get(key)||0)+h.amount)
 }
 const recap=[...sums].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k,v])=>k+'  '+Math.round(v))
 return {recap,cores:game.crystals.map(c=>Math.ceil(100*c.hp/c.max)),score:game.score,left:Math.ceil(game.config.duration-game.time),goal:game.config.scoreLimit,feed:[a.retreating&&!a.dead?'후퇴 감속':'',game.status(a),game.cover(a)||(game.time<game.until?game.feed:'')].filter(Boolean).join('  /  '),wait:a.dead?Math.ceil(a.respawnAt-game.time):0,skills:a.skills,icons:a.icons,cd:a.cd,kda:[a.kills,a.deaths,a.assists],team:a.team}
}
function escapeText(v){return String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')}
function setHUD(s){
 $('score').innerHTML=tag(0)+' ◆'+s.cores[0]+'%　'+(+s.score[0])+'　'+Math.floor(s.left/60)+'∶'+String(s.left%60).padStart(2,'0')+'　'+(+s.score[1])+'　◆'+s.cores[1]+'% '+tag(1)+'　<small>'+(+s.goal)+'킬 · '+escapeText(s.kda.join('/'))+'</small>'
 $('wait').textContent=s.wait?'부활 '+s.wait+'초':''
 const box=$('wait')
 box.style.cssText='text-align:center;font-size:clamp(12px,2.2vh,18px);white-space:pre-line;line-height:1.55;top:35%'
 if(s.wait&&s.recap.length)box.textContent+='\n직전 3초 피해 상위 3개\n'+s.recap.join('\n')
 $('toast').textContent=s.feed||''
 ;['q','e','r','dash'].forEach((k,i)=>{let cd=s.cd[i],icon=s.icons?.[i];if(icon&&/^assets[/]skills[/][a-z_]+[.]png$/.test(icon))$(k).style.backgroundImage='linear-gradient(#1016223d,#131c26b8),url('+icon+')';$(k).innerHTML=(cd>0?cd.toFixed(1):i===3?'대시':k.toUpperCase())+(i===3?'':'<br><span style="font-size:.66em">'+escapeText(s.skills[i])+'</span>');$(k).style.opacity=cd>0?.55:1})
}
function render(a,x,y,overlay=false){
 const elevation=walkHeight(x,y)/88
 const W=screenEl.width,H=screenEl.height,z=Math.max(W/1200,H/550)*(1-.075*elevation)*(1+Math.min(.055,a.zoom||0)),shake=Math.min(8,a.shake||0)
 const cx=Math.max(W/(2*z),Math.min(field.w-W/(2*z),x)),cy=Math.max(H/(2*z),Math.min(field.h-H/(2*z),y-32-60*elevation))
 const X=Math.round(W/2-cx*z+Math.sin(performance.now()*.1)*shake),Y=Math.round(H/2-cy*z)
 window.view={x:X,y:Y,z};g.setTransform(z,0,0,z,X,Y)
 if(overlay||moveTerrain(window.view,W,H))g.clearRect(-X/z-2,-Y/z-2,W/z+4,H/z+4)
 else paintFloor(g,window.view,W,H)
 const nearby=b=>Math.abs(b.x-cx)<W/(2*z)+330&&Math.abs(b.y-cy)<H/(2*z)+330
 const list=game.players.filter(b=>!b.dead&&game.canSee(a,b))
 window.inSight=m=>m.master?.team===a.team||game.canSee(a,m)
 for(let b of game.camps)if(!b.dead&&game.canSee(a,b)&&b.image.naturalWidth){
 let size=b.def.size*2;g.drawImage(b.image,b.x-size/2,b.y-size,size,size)
 burst(b,b.x,b.y-size*.5);health(b,b.x,b.y-size-10,52,4,'#ffd75c')}
 let order=list.filter(nearby).sort((a,b)=>a.y-b.y)
 const time=performance.now()/1000
 shade(a,cx,cy)
 for(const b of game.crystals)if(nearby(b))gem(b,time)
 wind(g,order,time,false)
 for(let b of order){
 g.save();g.translate(0,-walkHeight(b.x,b.y))
 g.save();g.beginPath();g.ellipse(b.x,b.y,26,10,0,0,7);g.fillStyle=colors[b.team]+'77';g.fill();g.lineWidth=3;g.strokeStyle=b===a?'white':colors[b.team];g.stroke();g.restore()
 b.unit.paint(game.flash(b))
 burst(b,b.x,b.y-42)
 g.restore()
 }
 for(const b of game.players)if(b.dead)finishHit(a,b)
 for(const b of game.camps)if(b.dead)finishHit(a,b)
 wind(g,order,time,true);let labels=[]
 for(let b of order){
 let xx=b.x,yy=b.y-walkHeight(b.x,b.y)-101
 // Nudge a nearby bar sideways first. Stack upwards so the sprite stays visible.
 for(;;){
  const clash=labels.find(l=>Math.abs(l.x-xx)<86&&Math.abs(l.y-yy)<29)
  if(!clash)break
  const side=clash.x+(xx>=clash.x?86:-86)
  if(Math.abs(side-b.x)<=24&&!labels.some(l=>Math.abs(l.x-side)<86&&Math.abs(l.y-yy)<29)){xx=side;break}
  xx=b.x;yy-=29
 }
 labels.push({x:xx,y:yy})
 health(b,xx,yy,76,6,colors[b.team])
 g.textAlign='center';g.lineWidth=3;g.font='bold 14px "Noto Sans CJK KR", sans-serif';g.strokeStyle='#162931';g.fillStyle='#fff';let label=(b===a?(crest(b)?'▲ 고지 · ':'▼ '):'')+b.name+(b.human?'':' AI')
 if(b.hp<=b.max*.2)label+=' · '+Math.max(1,Math.round(b.hp))+' HP'
 g.strokeText(label,xx,yy-5);g.fillText(label,xx,yy-5)
 }
 g.setTransform(1,0,0,1,0,0)
 let k=Math.min(W*.169,H*.30)/2600
 g.save();g.translate(W*.019,H*.032);g.scale(k,k);g.fillStyle='#0e222cd9';g.fillRect(0,0,2600,1520)
 for(let r of field.brush){g.fillStyle='#8aca5f';g.fillRect(r.x,r.y,r.w,r.h)}for(let r of field.hills){g.fillStyle='#eeb862';g.fillRect(r.x,r.y,r.w,r.h)}g.fillStyle='#749290';for(let r of field.walls)g.fillRect(r.x,r.y,r.w,r.h)
 for(const b of game.crystals){g.fillStyle=colors[b.team];g.save();g.translate(b.x,b.y);g.rotate(Math.PI/4);g.fillRect(-73,-73,146,146);g.restore()}
 for(const b of game.camps)if(!b.dead){g.fillStyle='#ffe27b';g.fillRect(b.x-39,b.y-39,78,78)}
 for(const b of game.players)if(game.onMap(a,b)){g.beginPath();g.arc(b.x,b.y,b===a?95:63,0,7);g.fillStyle=b===a?'white':colors[b.team];g.fill()}
 g.restore()
}
// Cache only the visual outline. Logical visibility is checked every simulation step.
const outlines=new WeakMap()
const rays=Array.from({length:128},(_,i)=>{
 const t=-Math.PI*2*i/128
 return [Math.cos(t)||1e-8,Math.sin(t)||1e-8]
})
function outline(p,now){
 const radius=game.sightRadius(p),old=outlines.get(p)
 if(old&&old.radius===radius&&((old.x===p.x&&old.y===p.y)||
    (now-old.time<65&&Math.abs(p.x-old.x)+Math.abs(p.y-old.y)<18)))return old.points
 const walls=game.sightWalls(p).filter(r=>r.x<=p.x+radius&&r.y<=p.y+radius&&r.x+r.w>=p.x-radius&&r.y+r.h>=p.y-radius)
 const points=old?.points||new Float32Array(256)
 let i=0
 for(const [dx,dy] of rays){
  let d=radius
  for(const r of walls){
   const x=(r.x-p.x)/dx,y=(r.y-p.y)/dy,u=x+r.w/dx,v=y+r.h/dy
   const near=Math.max(Math.min(x,u),Math.min(y,v))
   if(near>=0&&near<d&&near<=Math.min(Math.max(x,u),Math.max(y,v)))d=near
  }
  points[i++]=dx*d;points[i++]=dy*d
 }
 outlines.set(p,{time:now,x:p.x,y:p.y,radius,points})
 return points
}
function shade(viewer,cx,cy){
 const now=performance.now()
 g.save();g.fillStyle='#12273e59'
 const eyes=game.config.share?game.players.filter(p=>!p.dead&&p.team===viewer.team):viewer.dead?[]:[viewer]
 for(let j=0;j<eyes.length;j++){
  const p=eyes[j],points=outline(p,now)
  g.beginPath();g.rect(cx-700,cy-410,1400,820)
  g.moveTo(p.x+points[0],p.y+points[1])
  for(let i=2;i<points.length;i+=2)g.lineTo(p.x+points[i],p.y+points[i+1])
  g.closePath()
  if(j===eyes.length-1)g.fill('evenodd')
  else g.clip('evenodd')
 }
 if(!eyes.length)g.fillRect(cx-700,cy-410,1400,820)
 g.restore()
}
function health(b,x,y,width,h,color){
 const left=x-width/2
 g.fillStyle='#15212d';g.fillRect(left-2,y,width+4,h+4)
 const current=b.hp>0?Math.max(2,width*b.hp/b.max):0
 const white=Math.min(width,width*game.whiteHP(b)/b.max)
 if(white>current){g.fillStyle='#fffdf5';g.fillRect(left,y+2,white,h)}
 g.fillStyle=color;g.fillRect(left,y+2,current,h)
}
function burst(b,x,y){
 if(!b.impact)return
 const t=(game.time-b.impact.time)/.16
 if(t>=1)return
 g.save();g.translate(x,y);g.rotate((b.id%5)*.43)
 g.globalAlpha*=1-t*t
 for(let i=0;i<6;i++){
  g.rotate(Math.PI/3)
  const r=10+26*t,len=(i%2?12:21)*(1-t)
  g.fillStyle=i%2?'#ffca59':'#fffbe3'
  g.beginPath();g.moveTo(r-3,0);g.lineTo(r+3,-2.6);g.lineTo(r+len,0);g.lineTo(r+3,2.6);g.fill()
 }
 g.restore()
}
function finishHit(viewer,b){
 const hit=b.impact
 if(!hit?.viewers?.includes(viewer.id))return
 const t=game.time-hit.time
 if(t>=.30)return
 g.save();g.translate(0,-walkHeight(hit.x,hit.y))
 if(t<.115&&!b.neutral){
  g.save();g.globalAlpha=game.flash(b);b.unit.lastPose(game.flash(b));g.restore()
 }
 burst(b,hit.x,hit.y-42)
 const w=b.neutral?52:76
 g.globalAlpha=Math.min(1,(.30-t)/.1)
 const y=hit.y-(b.neutral?b.def.size*2+10:101)
 g.fillStyle='#15212d';g.fillRect(hit.x-w/2-2,y,w+4,10)
 g.fillStyle='#fffdf5';g.fillRect(hit.x-w/2,y+2,w*hit.white/b.max*Math.min(1,(.30-t)/.2),6)
 g.restore()
}
function gem(b,time){
 g.save();g.translate(b.x,b.y)
 g.fillStyle='#182737aa';g.beginPath();g.ellipse(0,0,49,19,0,0,7);g.fill()
 g.strokeStyle=colors[b.team];g.lineWidth=4;g.stroke()
 g.translate(0,-58+Math.sin(time*2)*4)
 const face=(color,...points)=>{g.fillStyle=color;g.beginPath();for(const p of points)g.lineTo(...p);g.closePath();g.fill()}
 const top=[0,-47],l=[-29,-5],r=[29,-5],mid=[0,4],bottom=[0,42]
 face('#efffff',l,top,mid);face(colors[b.team],top,r,mid)
 face(colors[b.team],l,mid,bottom);face(b.team?'#bd3545':'#127ab4',mid,r,bottom)
 burst(b,0,0);health(b,0,-66,86,7,colors[b.team])
 g.restore()
}
function result(s){
 running=false;hud.hidden=true;release()
 msg(escapeText(s.reason)+'　'+(s.win===null?'무승부':team(s.win)+' 승리')+'　'+escapeText(s.score.join(' ∶ ')),'<table><tr><th>팀</th><th>선수</th><th>처치</th><th>사망</th><th>도움</th><th>피해량</th></tr>'+s.rows.map(r=>'<tr><td>'+tag(r[0])+'</td>'+r.slice(1).map(v=>'<td>'+escapeText(v)+'</td>').join('')+'</tr>').join('')+'</table><button onclick="home24()">로비 복귀</button>')
}

// At most two new WebGL sprites per display frame, with priority for deferred actors.
let slots=2,paintFrame=0
const waiting=new Map()
window.pvpBudget=owner=>{
 waiting.set(owner,paintFrame)
 if(slots<=0)return false
 for(const [other,last] of waiting){
  if(last<paintFrame-1){waiting.delete(other);continue}
  if(other!==owner&&last<paintFrame)return false
  break
 }
 slots--;waiting.delete(owner);return true
}

// Online QA: one authoritative simulation, no browser-to-browser frame streaming.
let draftHero=null,draftWeapon=null,room,client,latest=null,sendTimer,paintStarted=false,reconnecting=false,sequence=0;
const neutral=()=>({x:0,y:0,fire:false,skill:-1,dash:false,drag:[0,0]});
const publicActor=b=>Object.fromEntries(['id','team','hero','weapon','name','human','x','y','hp','max','dead','kills','deaths','assists','impact','shake','zoom','cd','skills','icons','round','neutral','crystal','exposed','hidden'].map(k=>[k,b[k]]));
async function setupMatch(rows,options){
 roster=rows;settings=options;
 const previous=balance.heroes;if(options.normalization==='shared-base')balance.heroes={};try{game=battle(roster,settings)}finally{balance.heroes=previous;}
 if(!units.length)units.push(await first);
 while(units.length<rows.length)units.push(await frame());
 for(let i=0;i<rows.length;i++){
  const b=game.players[i];b.unit=units[i];await b.unit.init(b);
 }
}
function verdict(){return {reason:game.reason||(game.time>=game.config.duration?'시간 종료':'목표 킬 달성'),score:game.score,win:game.winner,rows:game.players.map(b=>[b.team,b.name,b.kills,b.deaths,b.assists,Math.round(b.total||0)])}}
function snapshot(viewer,frames){
 const visible=b=>game.canSee(viewer,b);
 const actors=game.players.filter(b=>b===viewer||b.team===viewer.team||visible(b)||b.impact?.viewers?.includes(viewer.id)&&game.time-b.impact.time<.3);
 const sightings=actors.map(b=>{
   const a=publicActor(b);let f=frames[b.id];
   if(f){f={...f};for(const key of ['allies','fx','shots','zones','bolts','trails'])f[key]=(f[key]||[]).filter(e=>e&&Number.isFinite(e.x)&&Number.isFinite(e.y)&&(b.team===viewer.team||game.canSee(viewer,{...e,team:b.team})));a.frame=f;}
   return a;
 });
 return {time:game.time,phase:game.phase,score:game.score,actors:sightings,camps:game.camps.filter(visible).map(publicActor),crystals:game.crystals.map(publicActor),map:game.players.filter(b=>game.onMap(viewer,b)&&!b.dead).map(b=>({id:b.id,x:b.x,y:b.y,team:b.team})),hud:info(viewer),result:game.phase==='ended'?verdict():null};
}
window.onlineAuthority={
 async catalog(){const u=await first;return u.list()},
 async init(rows,options){await setupMatch(rows,options);game.start();return true},
 advance(inputs,steps=2){
  for(let n=0;n<steps&&game.phase==='playing';n++){
   const safe={};for(const b of game.players){const i=inputs[b.id]||neutral();safe[b.id]=n===0?i:{...i,skill:-1,dash:false};}
   game.advance(1/60,safe,null);
  }
  const frames={};for(const b of game.players){try{frames[b.id]=b.unit.exportFrame()}catch(e){throw new Error('전투 프레임 '+b.hero+': '+e.message)}}
  return game.players.map(b=>({id:b.id,state:snapshot(b,frames)}));
 }
};
function safeText(s){return escapeText(s)}
function lobbyOnline(){
 release();running=false;hud.hidden=true;draftHero=draftWeapon=null;
 msg('바람숲 온라인 QA','<p>실제 유저 대전 · 초대 코드로 친구와 함께 플레이</p><label>닉네임 <input id="nick" maxlength="12" placeholder="닉네임"></label><label>인원 <select id="size"><option value="1">1:1</option><option value="2">2:2</option><option value="3" selected>3:3</option></select></label><button class="go" id="create">방 생성</button><p><input id="code" maxlength="6" placeholder="초대 코드" style="text-transform:uppercase"><button id="join">입장</button></p><p id="status">QA · 기존 계정/재화 저장 없음</p>');
 $('create').onclick=()=>connect(true);$('join').onclick=()=>connect(false);
}
async function connect(create){
 const name=$('nick').value.trim()||'게스트',code=$('code').value.trim().toUpperCase(),teamSize=+$('size').value;
 $('status').textContent='서버 연결 중…';$('create').disabled=$('join').disabled=true;
 try{
  client=new Colyseus.Client(location.origin.replace(/^http/,'ws'));
  if(create)room=await client.create('pvp',{name,teamSize});else{const res=await fetch('/api/room/'+encodeURIComponent(code));if(!res.ok)throw Error('존재하지 않는 방 또는 시작된 대전');const {id}=await res.json();room=await client.joinById(id,{name,code});}attach(room);
 }catch(e){$('status').textContent='연결 실패: '+e.message;$('create').disabled=$('join').disabled=false;}
}
function attach(r){
 room=r;sessionStorage.setItem('juyeop.pvp.qa.reconnect',r.reconnectionToken);
 r.onMessage('lobby',showRoom);
 r.onMessage('match',async data=>{
  try{
   if(!game){msg('전투 준비','원본 캐릭터 모델 로딩 중…');await setupMatch(data.roster,data.settings);}
   me=game.players.find(b=>b.id===data.id);if(!me)throw Error('내 캐릭터 없음');
   camX=me.x;camY=me.y;r.send('loaded');if(latest)applySnapshot(latest);
  }catch(e){fault(e);r.leave();}
 });
 r.onMessage('snapshot',s=>{latest=s;if(me)applySnapshot(s)});
 r.onMessage('errorMessage',s=>{$('error').textContent=String(s)});
 r.onMessage('notice',s=>{if(!running)msg('대전 준비',safeText(s));});
 r.onLeave(async code=>{
   clearInterval(sendTimer);release();running=false;hud.hidden=true;
   if(code===1000||code===4000){sessionStorage.removeItem('juyeop.pvp.qa.reconnect');lobbyOnline();return}
   if(reconnecting)return;reconnecting=true;
   msg('연결 복구 중','최대 30초 동안 재접속을 시도합니다.');
   for(let i=0;i<10;i++){await new Promise(ok=>setTimeout(ok,2500));try{attach(await client.reconnect(sessionStorage.getItem('juyeop.pvp.qa.reconnect')));reconnecting=false;return}catch{}}
   reconnecting=false;sessionStorage.removeItem('juyeop.pvp.qa.reconnect');lobbyOnline();
 });
 r.send('sync');
}
function showRoom(data){
 if(data.phase!=='lobby')return;
 const meInfo=data.players.find(p=>p.sessionId===room.sessionId)||data.self;
 if(!meInfo)return;
 const safePlayers=data.players.map(b=>'<p>'+safeText(b.name)+' · '+(b.team===null?'랜덤':tag(b.team))+' · '+(b.ready?'준비 완료':'선택 중')+'</p>').join('');
 msg('방 '+safeText(data.code),' <p>'+data.players.length+' / '+(data.teamSize*2)+'명 · AI 없음</p>'+safePlayers+'<p><button id="random">랜덤</button><button id="blue">청팀</button><button id="red">홍팀</button></p><div id="cards">'+heroes.map((h,i)=>'<button data-pick="'+i+'"><img src="'+(faces[h.name]||'')+'">'+safeText(h.name)+'</button>').join('')+'</div><div id="roleStats"></div><select id="gear"></select> <button class="go" id="ready">'+(meInfo.ready?'준비 취소':'준비 완료')+'</button><button id="exit">나가기</button>');
 pick=Math.max(0,heroes.findIndex(h=>h.id===(draftHero||meInfo.hero)));
 const choose=i=>{pick=i;const h=heroes[i],stat=HeroStats.get(h.id);draftHero=h.id;$('roleStats').textContent=stat.role+' · HP '+stat.hp;[...$('cards').children].forEach((b,j)=>b.classList.toggle('sel',j===i));$('gear').innerHTML=h.gear.map(([k,n])=>'<option value="'+safeText(k)+'">'+safeText(n)+'</option>').join('');const preferred=draftWeapon||meInfo.weapon;if(preferred&&h.gear.some(([k])=>k===preferred))$('gear').value=preferred;draftWeapon=$('gear').value;};
 choose(pick);$('gear').onchange=()=>draftWeapon=$('gear').value;for(const b of $('cards').children)b.onclick=()=>{draftWeapon=null;choose(+b.dataset.pick)};
 for(const [id,t] of [['random',null],['blue',0],['red',1]])$(id).onclick=()=>room.send('team',t);
 $('ready').onclick=()=>room.send('ready',{hero:heroes[pick].id,weapon:$('gear').value,ready:!meInfo.ready});
 $('exit').onclick=()=>{room.leave();home24()};
}
const seenIds=new Set(),mapIds=new Set();
function applySnapshot(s){
 game.time=s.time;game.score=s.score;game.phase=s.phase;seenIds.clear();mapIds.clear();
 for(const b of game.players){b.dead=true;b.impact=null;}
 for(const a of s.actors){const b=game.players.find(b=>b.id===a.id);if(!b)continue;seenIds.add(a.id);let pose=a.frame;Object.assign(b,a);b.unit.importFrame(pose,b);}
 for(const a of s.crystals)Object.assign(game.crystals.find(b=>b.id===a.id),a);
 for(const b of game.camps)b.dead=true;
 for(const a of s.camps){let b=game.camps.find(b=>b.id===a.id);if(!b)continue;Object.assign(b,a);}
 for(const a of s.map){mapIds.add(a.id);const b=game.players.find(b=>b.id===a.id);if(b&&!seenIds.has(a.id)){b.x=a.x;b.y=a.y;b.dead=false;}}
 game.canSee=(a,b)=>b.neutral?!b.dead:seenIds.has(b.master?.id??b.id)||b.crystal;
 game.onMap=(a,b)=>mapIds.has(b.id);
 if(s.result){clearInterval(sendTimer);return result(s.result);}
 setHUD(s.hud);
 if(!running){running=true;menu.hidden=true;hud.hidden=false;release();clearInterval(sendTimer);sendTimer=setInterval(()=>{if(running&&room)room.send('input',{...input(),seq:++sequence})},50);}
 if(!paintStarted){paintStarted=true;let last=performance.now();function loop(now){if(!running){paintStarted=false;return}const dt=Math.min(.067,(now-last)/1000);last=now;slots=2;paintFrame++;let f=1-Math.exp(-12*dt);camX+=(me.x-camX)*f;camY+=(me.y-camY)*f;try{render(me,camX,camY)}catch(e){fault(e)}requestAnimationFrame(loop)}requestAnimationFrame(loop);}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){release();room?.send('input',{...neutral(),seq:++sequence});}});
window.addEventListener('pagehide',release);
if(!window.authority)first.then(async u=>{units=[u];heroes=u.list();lobbyOnline();const token=sessionStorage.getItem('juyeop.pvp.qa.reconnect');if(token){try{client=new Colyseus.Client(location.origin.replace(/^http/,'ws'));attach(await client.reconnect(token));}catch{sessionStorage.removeItem('juyeop.pvp.qa.reconnect')}}}).catch(fault);
