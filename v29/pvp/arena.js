(function(w){
const G=w.PvPGeometry,field=w.field={w:2600,h:1520,walls:[],camps:[{x:1300,y:195},{x:1300,y:1325},{x:660,y:402},{x:1940,y:402},{x:660,y:1118},{x:1940,y:1118}]}
for(let [x,y,width,h,kind] of [[430,355,105,250,0],[750,522,260,90,1],[990,210,120,150,0],[1145,435,310,72,2],[640,157,165,80,2],[875,680,85,67,2]]){
 for(let X of new Set([x,2600-x-width]))for(let Y of [y,1520-y-h])field.walls.push({x:X,y:Y,w:width,h,kind})
}
// Keep the mid lane wide enough for a team to pass.
field.walls=field.walls.filter(r=>r.y!==680&&r.y!==773)
// Both sides can walk through cover. Hill crests block sight at ground level.
field.brush=[]
field.hills=[]
for(let x of [1100,1500])for(let y of [603,917])field.brush.push({x:x-92,y:y-54,w:184,h:108})
// These rails affect walking, dashes and knockback, not projectiles.
field.solid=field.walls.slice()
for(const x of [680,1920]){
 field.hills.push({x:x-100,y:686,w:200,h:138})
 const rail=(dx,y,w,h)=>field.solid.push({x:x+dx,y,w,h})
 rail(-110,671,220,15)
 for(const side of [-1,1]){
  const left=side<0
  rail(left?-110:96,685,14,36)
  rail(left?-204:96,713,108,8)
  rail(left?-204:96,799,108,8)
  rail(left?-110:96,799,14,41)
  rail(left?-110:39,824,71,16)
  rail(left?-46:39,840,7,56)
 }
}
const inside=(p,r)=>p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h
const brush=p=>field.brush.find(r=>inside(p,r)),hill=p=>field.hills.find(r=>inside(p,r))
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),clear=w.clear=(a,b)=>G.visible(a,b,field.walls,Infinity)
// Surface height is shared by rendering, contact checks and movement.
w.crest=hill
w.walkHeight=(x,y)=>{
 const dx=Math.abs(Math.min(x,2600-x)-680)
 if(y<680||y>905||dx>=208)return 0
 const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)}
 if(dx>100)return Math.abs(y-760)<=39?88*ease((208-dx)/108):0
 if(y>824)return dx<=39?88*ease((905-y)/81):0
 return 88
}
const cliffs=field.solid.slice(field.walls.length)
w.canContact=(a,b)=>hill(a)===hill(b)&&Math.abs(w.walkHeight(a.x,a.y)-w.walkHeight(b.x,b.y))<32&&
 G.visible(a,b,field.walls,Infinity)&&G.visible(a,b,cliffs,Infinity)
const expanded=field.solid.map(r=>({x:r.x-18,y:r.y-18,w:r.w+36,h:r.h+36}))
const pass=(a,b)=>G.visible(a,b,expanded,Infinity)
const nodes=expanded.flatMap(r=>[r.x-6,r.x+r.w+6].flatMap(x=>[r.y-6,r.y+r.h+6].map(y=>({x,y}))))
const cost=nodes.map(a=>nodes.map(b=>pass(a,b)?dist(a,b):Infinity))
for(let k=0;k<nodes.length;k++)for(let i=0;i<nodes.length;i++){
 const row=cost[i],via=row[k];if(!Number.isFinite(via))continue
 for(let j=0;j<nodes.length;j++)if(via+cost[k][j]<row[j])row[j]=via+cost[k][j]
}
function route(a,b){
 if(pass(a,b))return b
 let best=Infinity,to=b,ends=nodes.map(n=>pass(n,b)?dist(n,b):Infinity)
 nodes.forEach((n,i)=>{if(dist(a,n)<4||!pass(a,n))return;let end=Infinity;for(let j=0;j<ends.length;j++)end=Math.min(end,cost[i][j]+ends[j]);let len=dist(a,n)+end;if(len<best){best=len;to=n}})
 return to
}
const base={attack:1,hp:2900,defense:0,damage:1,speed:1,attackSpeed:1,cooldown:1,stun:.7,fear:.7,slow:.8,heal:.8,shield:1,petDamage:1,petHP:1,ranges:{}}
w.balance={base,heroes:{hyeongon:{petDamage:1.32,petHP:1.25,damage:1.08},gyeongsu:{damage:1.12},jiyoung:{damage:.90},daegeon:{damage:.95},eunsuk:{damage:1.08},gyeongchan:{damage:1.06}}}
const spawn=a=>({x:a.team?2290:310,y:760+((a.id%3)-1)*108})
let serial=100
w.nextId=()=>++serial
w.battle=function(roster,options){
 let m=new w.PvPMatch.Match(roster,options),players=m.players
 m.crystals=[0,1].map(team=>({team,id:80+team,crystal:true,x:team?2200:400,y:760,hp:12000,max:12000,dead:false}))
 // Absolute match time keeps host and guest renders from advancing the trail twice.
 m.whiteHP=b=>b.impact?Math.max(b.hp,b.impact.white-850*Math.max(0,m.time-b.impact.time-.10)):b.hp
 m.flash=b=>b.impact?Math.max(0,1-(m.time-b.impact.time)/.115):0
 function impact(b,before){
  if(!(before>b.hp))return
  const white=Math.max(before,m.whiteHP(b))
  const hit=b.impact={time:m.time,white,x:b.x,y:b.y}
  if(b.hp<=0&&!b.crystal){
   // Only observers who saw the target when it fell can see the final burst.
   hit.viewers=players.filter(p=>p.team===b.team||m.canSee(p,b)).map(p=>p.id)
  }
 }
 function logHit(b,name,source,amount){
  if(amount<=0)return
  impact(b,b.hp+amount)
  b.recent=b.recent.filter(h=>m.time-h.time<=3)
  b.recent.push({time:m.time,name,source,amount})
 }
 function revive(a){
 Object.assign(a,spawn(a),{hp:a.max,impact:null,recent:[],effects:{},charge:null,notice:null,dead:false,hidden:false,bleeder:null,charm:false,vx:0,vy:0,stun:0,stop:0,flash:0,fear:0,bleed:0,vulnerable:0,skillSlow:0,skillSlowFactor:1,cd:[0,0,0,0],exposed:0,guard:m.time+1.6,goal:null,think:0,patrol:0,casts:a.casts||[0,0,0]})
 }
 for(let a of players){a.tune={...base,...w.balance.heroes[a.hero],...w.HeroStats.get(a.hero)};a.max=a.tune.hp;revive(a)}
 const rolls=options.random||Math.random
 const labels={power:'공격',armor:'방어',haste:'이속'}
 function spawnCamp(point,i,round){
  const def=w.PVP_MONSTERS[(Math.floor(i/2)+round)%w.PVP_MONSTERS.length],image=new w.Image()
  const src=def.images[i%def.images.length];image.src=typeof src==='number'?w.campArt[src]:src
  return {...point,id:90+i,round,team:2,neutral:true,def,image,ready:0,hp:def.hp,max:def.hp}
 }
 m.camps=options.camps!==false&&w.PVP_MONSTERS?field.camps.map((point,i)=>spawnCamp(point,i,0)):[]
 const active=(a,key)=>a.effects[key]?.until>m.time?a.effects[key].value:0
 m.modifiers=a=>({attack:1+active(a,'power'),defense:active(a,'armor'),speed:1+active(a,'haste')})
 m.status=a=>{
  const parts=[]
  const secs=t=>Math.ceil(t-m.time)+'초'
  if(a.notice?.until>m.time)parts.push(a.notice.text)
  if(a.charge?.until>m.time)parts.push('다음 타격 '+labels[a.charge.key]+'↓ '+secs(a.charge.until))
  for(const key in a.effects){
   const effect=a.effects[key]
   if(effect.until>m.time)parts.push(labels[key]+(effect.value>0?'↑':'↓')+secs(effect.until))
  }
  return parts.join(' · ')
 }
 function reward(a){
  const n=rolls()
  if(n<.30){a.notice={text:'몬스터 처치 · 효과 없음',until:m.time+2};return}
  if(n<.46){
   const before=a.hp
   a.hp=Math.min(a.max,a.hp+Math.round(a.max*.18))
   a.unit.syncHealth?.()
   a.notice={text:'회복 +'+Math.round(a.hp-before),until:m.time+2};return
  }
  const key=['power','armor','haste'][Math.floor(rolls()*3)]
  if(n<.82)a.effects[key]={value:key==='armor'?.08:.12,until:m.time+15}
  else a.charge={key,until:m.time+15}
 }
 function defeat(a,b){
  if(b.dead||m.phase!=='playing'||b.hp>0)return
  b.hp=0
  if(!a||!m.kill(a.id,b.id)){
   b.dead=true;b.deaths++;b.respawnAt=m.time+m.config.respawn;b.contributors.clear()
  }
  b.pets=[];b.effects={};b.charge=null;b.notice=null
  m.feed=(a?a.name+'  ▸  ':'')+b.name+' 쓰러짐';m.until=m.time+3
 }
 function sees(a,b){
 if(a.dead||b.dead||b.hidden)return false
 const h=hill(a),d=dist(a,b)
 if(d>(options.sight||550)+(h?110:0)||!clear(a,b))return false
 const cover=brush(b),high=hill(b),revealed=b.exposed>m.time
 if(!revealed&&cover&&d>85&&!inside(a,cover))return false
 if(!h){
  if(high&&!revealed&&d>185)return false
  if(!high&&field.hills.some(r=>G.intersects(a,b,r)))return false
 }
 return true
}
m.sightRadius=a=>(options.sight||550)+(hill(a)?110:0)
m.sightWalls=a=>hill(a)?field.walls:field.walls.concat(field.hills)
m.expose=a=>{a.exposed=m.time+1.6}
m.cover=a=>{
 if(a.dead)return ''
 const green=brush(a),high=hill(a)
 if(!green&&!high)return ''
 if(a.exposed>m.time)return (high?'고지 · ':'')+'노출 '+(a.exposed-m.time).toFixed(1)+'초'
 if(players.some(b=>a.team!==b.team&&sees(b,a)))return high?'고지 · 발각':'발각'
 return green?'수풀 은폐':'고지 시야 +110'
}
m.canSee=(a,b)=>a.team===(b.master||b).team||sees(a,b)||(options.share&&players.some(q=>q.team===a.team&&q!==a&&sees(q,b)))
m.onMap=(a,b)=>!b.dead&&(a.team===b.team||players.some(q=>q.team===a.team&&sees(q,b)))
w.reveal=m.expose
 w.damage=(a,b,n,source='기본 공격')=>{
 if(m.phase!=='playing'||a.dead||b.dead||a.team===b.team||!(n>0))return
 n*=1+active(a,'power')
 if(b.crystal){
  const old=b.hp;b.hp=Math.max(0,b.hp-n);impact(b,old)
  if(!b.hp){b.dead=true;m.finish();m.winner=a.team;m.reason='수정 파괴'}
  return
 }
 if(b.neutral){
 const oldHP=b.hp;b.hp=Math.max(0,b.hp-n);impact(b,oldHP);b.dead=b.hp<=0
 if(b.dead){b.respawnAt=m.time+25;reward(a);return}
 if(m.time>=b.ready&&dist(a,b)<=b.def.radius&&a.hp>b.def.damage){const old=a.hp;a.unit.receive(b.def.damage,active(a,"armor"));logHit(a,'중립 몬스터','반격',old-a.hp);b.ready=m.time+b.def.cooldown/30}
 return
 }
 if(b.master){b.hp=Math.max(0,b.hp-n);b.dead=b.hp<=0;return}
 if(m.time<b.guard)return
 // Limit the counter after Wave multipliers, before shields and evasion.
 if(source==='항복 반격')n=Math.min(n,Math.floor(b.max*.45))
 const before=b.hp;b.unit.receive(n,active(b,"armor"))
 logHit(b,a.name,source,before-b.hp)
 if(before>b.hp){m.hit(a.id,b.id);a.total=(a.total||0)+before-b.hp}
 if(before>b.hp&&a.charge?.until>m.time){
  const key=a.charge.key
  b.effects[key]={value:key==='armor'?-.08:-.12,until:m.time+6}
  a.charge=null
 }
 defeat(a,b)
 }
 function bot(a,targets){
 let t=targets.find(b=>!b.neutral)||targets.find(b=>dist(a,b)<270&&pass(a,b)),d=t?dist(a,t):Infinity,reach=Math.min(420,a.range*.77)
 if(!t){
 let flank=a.id%3,way=[flank===1?{x:1300,y:760}:{x:a.team?1500:1100,y:flank?917:603},{x:1300,y:760}]
 t=a.patrol>=2?m.crystals[1-a.team]:way[a.patrol];if(a.patrol<2&&dist(a,t)<40)a.patrol++
 }
 if(m.time>=a.think||!a.goal||dist(a,a.goal)<7){a.goal=route(a,t);a.think=m.time+.18}
 let g=d<430&&pass(a,t)?t:a.goal,dx=g.x-a.x,dy=g.y-a.y
 let skill=-1
 if(d<Math.max(reach,160)&&m.time>a.action){skill=[2,0,1].find(i=>a.cd[i]<=0)??-1;a.action=m.time+.46+Math.random()*.4}
 const blocked=a.melee&&Number.isFinite(d)&&!w.canContact(a,t)
 const move=blocked||d>reach?1:d<reach*.5&&reach>140?-.6:0
 return {x:dx*move,y:dy*move,fire:!blocked&&d<=a.range+12,skill,dash:d>reach+115&&d<reach+190&&a.cd[3]<=0}
 }
 m.advance=(dt,inputs={},viewer)=>{
 for(let id of m.tick(dt)){let a=players.find(a=>a.id===id);revive(a);a.unit.reset()}
 if(m.phase!=='playing')return
 for(let i=0;i<m.camps.length;i++){
  const b=m.camps[i]
  if(b.dead&&m.time>=b.respawnAt)m.camps[i]=spawnCamp(field.camps[i],i,b.round+1)
 }
 for(const a of players)if(!a.dead&&a.hp<=0)defeat(null,a)
 let all=players.filter(a=>!a.dead).flatMap(a=>[a,...(a.pets||[]).filter(p=>p.hp>0&&p.t>0)])
 all.push(...m.camps.filter(b=>!b.dead))
 for(let a of players){
 if(a.dead||m.phase!=='playing')continue
 for(let k of ['stun','fear','skillSlow','vulnerable','bleed','stop','flash'])a[k]=Math.max(0,a[k]-dt)
 if(a.bleed>0&&(a.bleedTick-=dt)<=0&&a.bleeder){a.bleedTick=1;a.bleeder.unit.bleed(a);if(a.dead)continue}
 let targets=all.filter(b=>(b.master||b).team!==a.team&&!(m.time<b.guard)&&sees(a,b)).sort((b,c)=>dist(a,b)-dist(a,c))
 const objective=m.crystals[1-a.team]
 if(sees(a,objective))targets.push(objective)
 a.speedFactor=1+active(a,'haste')
 let input=inputs[a.id]||bot(a,targets)
 if(a.fear>0&&targets[0]){let b=targets[0],s=a.charm?-1:1;input={x:(a.x-b.x)*s,y:(a.y-b.y)*s,skill:-1}}
 let dx=a.vx*dt,dy=a.vy*dt
 for(let b of players)if(b!==a&&!b.dead&&dist(a,b)<37){let f=(37-dist(a,b))*dt*6/(dist(a,b)||1);dx+=(a.x-b.x)*f;dy+=(a.y-b.y)*f}
 Object.assign(a,G.move(a,dx,dy,16,field.solid,field));a.vx*=Math.exp(-9*dt);a.vy*=Math.exp(-9*dt)
 a.unit.tick(dt,targets,input,!!viewer&&m.canSee(viewer,a)&&dist(a,viewer)<560)
 if(a.hp<=0)defeat(null,a)
 }
 }
 for(let a of players)a.action=0
 return m
}
})(window)
