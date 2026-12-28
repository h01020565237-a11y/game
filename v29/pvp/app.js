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
window.first=frame()
window.onunhandledrejection=e=>fault(e.reason)
window.onerror=(m,u,l,c,e)=>fault(e||m)
let heroes,units=[],game,me,pick=0,side=0,settings={},running=false,camX=1300,camY=760,net=null,roster,peer=false,seq=0
const screenEl=$('screen'),menu=$('menu'),hud=$('hud'),g=ctx
const team=t=>t?'홍팀':'청팀',tag=t=>'<span style="color:'+colors[t]+'">'+team(t)+'</span>'
const msg=(title,body)=>{menu.hidden=false;menu.innerHTML='<article><b>JUYEOP TECH　 /　 3 VS 3</b><h2>'+title+'</h2>'+body+'</article>'}
function size(){
 let ratio=Math.min(devicePixelRatio||1,Math.sqrt(2400000/(innerWidth*innerHeight)))
 screenEl.width=Math.round(innerWidth*ratio);screenEl.height=Math.round(innerHeight*ratio)
}
size();onresize=size
function home24(){location.replace(new URL('play-v29-r2.html?v=20261217-v29-pvp-r24#from-pvp',location.href))}
let slot24='guest',sfx24=true
try{
 slot24=JSON.parse(localStorage.getItem('juyeop.live.slot.v1'))?.id||'guest'
 sfx24=JSON.parse(localStorage.getItem('juyeop.settings.v1.'+slot24))?.sound!==false
}catch{}
const roomKey24='juyeop.room.v1.'+slot24
function lobby(){
 g.setTransform(screenEl.width/1520,0,0,screenEl.height/860,-540*screenEl.width/1520,-330*screenEl.height/860)
 paintFloor(g)
 window.view={x:0,y:0,z:.25};wind(g,[],0,false)
 msg('','<h1>바람숲 <b>PvP</b></h1><p>숲속 구릉지 · 3대3 · 목표 킬 달성 또는 상대 수정 파괴</p><p>수풀에 숨거나 언덕에서 시야를 넓히세요. 공격하면 1.6초 동안 노출됩니다.</p><button class=go onclick="room()">AI 연습방 생성</button><button onclick="home24()">게임 로비</button><p style="margin:3vh 0 0">WASD / 방향키 이동　스페이스 공격　Shift 대시　Q E R 스킬</p>')
}
first.then(u=>{units=[u];heroes=u.list();lobby()})
function room(){
 msg('AI 연습방','<p>나 1명 + AI 5명 · 로컬 전용</p>시간 <select id=duration><option value=300>5분</option><option value=180>3분</option><option value=60>1분</option><option value=30>30초</option></select> 목표 <select id=limit><option>20</option><option>10</option><option>5</option><option>1</option></select>킬　<label><input style="width:auto" type=checkbox id=share>전투 화면 시야 공유</label><label><input type=checkbox style="width:auto" id=camps checked>중립 몬스터</label><br><br><button onclick="lobby()">뒤로</button><button class=go onclick="queue()">방 입장</button>')
 try{
  const p=JSON.parse(localStorage.getItem(roomKey24))
  if([300,180,60,30].includes(p?.duration))$('duration').value=p.duration
  if([20,10,5,1].includes(p?.scoreLimit))$('limit').value=p.scoreLimit
  for(const id of ['share','camps'])if(typeof p?.[id]==='boolean')$(id).checked=p[id]
 }catch{}
 for(const id of ['duration','limit','share','camps'])$(id).onchange=saveRoom24
}
function saveRoom24(){
 settings={duration:+$('duration').value,scoreLimit:+$('limit').value,share:$('share').checked,camps:$('camps').checked}
 try{localStorage.setItem(roomKey24,JSON.stringify(settings))}catch{}
}
function queue(){
 saveRoom24()
 msg('매칭 대기','<p>내 자리 1 / 6　·　빈자리 5곳은 AI가 맡습니다.</p><button onclick="room()">뒤로</button><button onclick="selectHero(Math.floor(Math.random()*2))">랜덤 배정</button><button onclick="selectHero(0)">'+tag(0)+'</button><button onclick="selectHero(1)">'+tag(1)+'</button>')
}
function selectHero(t){
 side=t
 msg(tag(t)+'　캐릭터 선택','<div id=cards>'+heroes.map((a,i)=>'<button onclick="choose('+i+')"><img src="'+faces[a.name]+'">'+a.name+'</button>').join('')+'</div><div id=roleStats style="margin-bottom:1vh"></div>무기 <select id=gear></select> <button onclick="home24()">나가기</button><button class=go onclick="ready()">준비 완료</button>')
 choose(pick)
}
function choose(i){
 pick=i;Array.from($('cards').children).forEach((b,j)=>b.classList.toggle('sel',i===j))
 const info=HeroStats.get(heroes[i].id)
 $('roleStats').textContent=info.role+'　HP '+info.hp+' · 평타 '+Math.round(info.attack*100)+'% · 공속 '+Math.round(info.attackSpeed*100)+'% · 이속 '+Math.round(info.speed*100)+'% · 피해 감소 '+Math.round(info.defense*100)+'%'
 $('gear').innerHTML=heroes[i].gear.map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')
}
function ready(){
 const weapon=$('gear').value
 if(net){send({type:'ready',pick,weapon});msg('준비 완료','다른 참가자의 선택을 기다립니다.');return}
 prepare([{slot:side*3,pick,weapon}])
}
async function prepare(members){
 const pool=heroes.filter((h,i)=>!members.some(p=>p.pick===i))
 roster=Array.from({length:6},(_,id)=>{
 let member=members.find(p=>p.slot===id),h=member?heroes[member.pick]:pool.splice(Math.floor(Math.random()*pool.length),1)[0]
 return {id,team:Math.floor(id/3),hero:h.id,name:h.name,weapon:member&&h.gear.some(([k])=>k===member.weapon)?member.weapon:h.gear[0][0],human:!!member}
 })
 msg('전투 준비','<p>'+roster.map(a=>tag(a.team)+' '+a.name+(a.human?'':' AI')).join('　')+'</p><div id=loading>원본 모델 로딩 중</div>')
 while(units.length<6)units.push(await frame())
 game=battle(roster,settings)
 me=game.players[members[0].slot]
 let count=0
 for(let i=0;i<6;i+=2)await Promise.all(game.players.slice(i,i+2).map(async a=>{a.unit=units[a.id];await a.unit.init(a);$('loading').textContent='캐릭터 준비 '+(++count)+' / 6'}))
 $('loading').innerHTML='<button class=go onclick="start()">전투 시작</button>'
}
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
$('leave').onclick=()=>home24()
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
 running=false;imageSeq=++seq;hud.hidden=true;release()
 msg(escapeText(s.reason)+'　'+(s.win===null?'무승부':team(s.win)+' 승리')+'　'+escapeText(s.score.join(' ∶ ')),'<table><tr><th>팀</th><th>선수</th><th>처치</th><th>사망</th><th>도움</th><th>피해량</th></tr>'+s.rows.map(r=>'<tr><td>'+tag(r[0])+'</td>'+r.slice(1).map(v=>'<td>'+escapeText(v)+'</td>').join('')+'</tr>').join('')+'</table><button onclick="home24()">로비 복귀</button>'+(peer?'':'<button class=go onclick="again()">재경기</button>'))
}
function again(){msg('재경기 준비','캐릭터 초기화 중');game=battle(roster,settings);for(let a of game.players){a.unit=units[a.id]}me=game.players[me.id];Promise.all(game.players.map(a=>a.unit.init(a))).then(start)}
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
function start(){
 epoch++;release();for(let u of units)u.wake();game.start();running=true;menu.hidden=true;hud.hidden=false;setHUD(info(me));camX=me.x;camY=me.y
 let t=performance.now(),lastUI=0,acc=0
 function loop(now){
 if(!running)return
 slots=2
 paintFrame++
 let dt=Math.max(0,Math.min(.067,(now-t)/1000));t=now;acc+=dt
 while(acc>=1/60&&game.phase==='playing'){let inputs={[me.id]:input()};if(net)networkInputs(inputs);game.advance(1/60,inputs,sfx24?me:null);acc-=1/60}
 if(game.phase==='ended'){
 let s={reason:game.reason||(game.time>=game.config.duration?'시간 종료':'목표 킬 달성'),score:game.score,win:game.winner,rows:game.players.map(b=>[b.team,b.name+(b.human?'':' AI'),b.kills,b.deaths,b.assists,Math.round(b.total||0)])};if(net)send({type:'end',result:s});return result(s)}
 let f=1-Math.exp(-12*dt);camX+=(me.x-camX)*f;camY+=(me.y-camY)*f
 if(net)broadcast(now)
 render(me,camX,camY);if(now-lastUI>80){setHUD(info(me));lastUI=now}
 requestAnimationFrame(loop)
 }
 requestAnimationFrame(loop)
}
// Guest devices receive only their own rendered viewport and public score.
function lan(){
 msg('LAN 친구 대전','<p>같은 네트워크에서 방장이 실행한 서버로 접속하세요. 방장이 전투를 진행하며 참가자는 자기 화면만 받습니다. 게스트는 무음입니다.</p><input id=code maxlength=6 inputmode=numeric placeholder="숫자 6자리"><button onclick="connectRoom(true)">방 생성</button><button onclick="connectRoom(false)">입장</button><button onclick="lobby()">뒤로</button>')
}
async function send(payload){
 let r=await fetch('/cmd',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...net,...payload})})
 let text=await r.text();if(!r.ok){$('error').textContent=text;return null}
 $('error').textContent='';return text
}
let remote={},busy=false,lastSent=0,guestTick=null,imageSeq=0
async function connectRoom(create){
 net={code:$('code').value}
 let answer=await send({type:create?'create':'join'});if(!answer)return
 let reply=JSON.parse(answer);net.id=reply.id;peer=!reply.host
 const source=new EventSource('/events?'+new URLSearchParams(net))
 function closed(){source.close();running=false;hud.hidden=true;clearInterval(guestTick);msg('연결 종료','<button onclick="home24()">로비 복귀</button>')}
 source.onerror=closed
 source.onmessage=e=>{
 let v=JSON.parse(e.data)
 if(v.type==='closed')return closed()
 if(v.type==='waiting')msg('매칭 대기　'+net.code,'<p>'+v.list.map((q,i)=>(q.me?'나':'P'+(i+1))+' · '+(q.side<0?'랜덤':tag(q.side))).join('　　 ')+'</p><p>빈자리 '+(6-v.list.length)+'곳은 AI로 채웁니다.</p><button onclick="send({type:\x27side\x27,side:-1})">랜덤</button><button onclick="send({type:\x27side\x27,side:0})">청팀</button><button onclick="send({type:\x27side\x27,side:1})">홍팀</button>'+(peer?'방장 결정 대기':'<button class=go onclick="send({type:\x27lock\x27})">팀 확정</button>')+'<button onclick="home24()">나가기</button>')
 if(v.type==='pick')selectHero(v.side)
 if(v.type==='load')prepare(v.members)
 if(v.type==='input'){
 let old=remote[v.slot];remote[v.slot]={...v.data,at:performance.now()}
 if(old?.skill>=0&&v.data.skill<0){remote[v.slot].skill=old.skill;remote[v.slot].drag=old.drag}
 if(old?.dash)remote[v.slot].dash=true
 }
 if(v.type==='view'){
 if(!running){release();running=true;menu.hidden=true;hud.hidden=false;guestTick=setInterval(()=>{if(!busy){busy=true;send({type:'input',data:input()}).finally(()=>busy=false)}},33)}
 const s=v.data,im=new Image(),stamp=++seq
 im.onload=()=>{if(stamp<=imageSeq||!running)return;imageSeq=stamp;g.setTransform(1,0,0,1,0,0);const {x,y,z}=s.view;g.setTransform(z*screenEl.width/im.width,0,0,z*screenEl.height/im.height,x*screenEl.width/im.width,y*screenEl.height/im.height);if(moveTerrain(s.view,im.width,im.height))g.clearRect(-x/z-2,-y/z-2,im.width/z+4,im.height/z+4);else paintFloor(g,s.view,im.width,im.height);g.setTransform(1,0,0,1,0,0);g.drawImage(im,0,0,screenEl.width,screenEl.height)}
 if(s.png.startsWith("data:image/png;base64,"))im.src=s.png;setHUD(s.info)
 }
 if(v.type==='end'){clearInterval(guestTick);result(v.result)}
 }
}
function networkInputs(inputs){
 for(let b of game.players)if(b.human&&b!==me){
 let d=remote[b.id];inputs[b.id]=d&&performance.now()-d.at<400?{...d}:{x:0,y:0,skill:-1}
 if(d){d.skill=-1;d.dash=false}
 }
}
// Static terrain is local to each guest. Encode only visible actors and effects.
let nextGuest=0,epoch=0
function broadcast(now){
 const guests=game.players.filter(b=>b.human&&b!==me)
 if(!guests.length||now-lastSent<80/guests.length||busy)return
 const a=guests[nextGuest++%guests.length],stamp=epoch
 lastSent=now;busy=true
 render(a,a.x,a.y,true)
 const view=window.view,meta=info(a)
 screenEl.toBlob(blob=>{
  if(!blob||!running||epoch!==stamp){busy=false;return}
  const reader=new FileReader()
  reader.onerror=()=>{busy=false}
  reader.onload=()=>{
   if(!running||epoch!==stamp){busy=false;return}
   send({type:'view',slot:a.id,data:{png:reader.result,view,info:meta}}).finally(()=>busy=false)
  }
  reader.readAsDataURL(blob)
 },'image/png')
}
