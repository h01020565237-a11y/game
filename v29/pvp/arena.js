(function(w){
const G=w.PvPGeometry,field=w.field={w:2600,h:1520,walls:[],camps:[{x:1300,y:195,type:null},{x:1300,y:1325,type:null}]}
for(let [x,y,width,h,kind] of [[430,355,105,250,0],[750,522,260,90,1],[990,210,120,150,0],[1145,435,310,72,2],[640,157,165,80,2],[875,680,85,67,2]]){
 for(let X of new Set([x,2600-x-width]))for(let Y of [y,1520-y-h])field.walls.push({x:X,y:Y,w:width,h,kind})
}
// Keep the mid lane wide enough for a team to pass.
field.walls=field.walls.filter(r=>r.y!==680&&r.y!==773)
// Both sides can walk through cover. Hill crests block sight at ground level.
field.brush=[]
field.hills=[]
for(let x of [1100,1500])for(let y of [603,917])field.brush.push({x:x-92,y:y-54,w:184,h:108})
for(let x of [680,1920])field.hills.push({x:x-100,y:653,w:200,h:214})
const inside=(p,r)=>p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h
const brush=p=>field.brush.find(r=>inside(p,r)),hill=p=>field.hills.find(r=>inside(p,r))
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),clear=w.clear=(a,b)=>G.visible(a,b,field.walls,Infinity)
const expanded=field.walls.map(r=>({x:r.x-18,y:r.y-18,w:r.w+36,h:r.h+36}))
const pass=(a,b)=>G.visible(a,b,expanded,Infinity)
const nodes=expanded.flatMap(r=>[r.x-6,r.x+r.w+6].flatMap(x=>[r.y-6,r.y+r.h+6].map(y=>({x,y}))))
const cost=nodes.map(a=>nodes.map(b=>pass(a,b)?dist(a,b):Infinity))
for(let k in nodes)for(let i in nodes)for(let j in nodes)cost[i][j]=Math.min(cost[i][j],cost[i][k]+cost[k][j])
function route(a,b){
 if(pass(a,b))return b
 let best=Infinity,to=b,ends=nodes.map(n=>pass(n,b)?dist(n,b):Infinity)
 nodes.forEach((n,i)=>{if(dist(a,n)<4||!pass(a,n))return;let len=dist(a,n)+Math.min(...cost[i].map((c,j)=>c+ends[j]));if(len<best){best=len;to=n}})
 return to
}
const base={hp:2900,defense:0,damage:1,speed:1,attackSpeed:1,cooldown:1,stun:.7,fear:.7,slow:.8,heal:.8,shield:1,petDamage:1,petHP:1,ranges:{}}
w.balance={base,heroes:{hyeongon:{petDamage:1.32,petHP:1.25,damage:1.08},gyeongsu:{damage:1.12,hp:3100},jiyoung:{damage:.90},daegeon:{damage:.95},eunsuk:{damage:1.08},gyeongchan:{damage:1.06}}}
const spawn=a=>({x:a.team?2290:310,y:760+((a.id%3)-1)*108})
let serial=100
w.nextId=()=>++serial
w.battle=function(roster,options){
 let m=new w.PvPMatch.Match(roster,options),players=m.players
 m.crystals=[0,1].map(team=>({team,id:80+team,crystal:true,x:team?2200:400,y:760,hp:12000,max:12000,dead:false}))
 function logHit(b,name,source,amount){
  if(amount<=0)return
  b.recent=b.recent.filter(h=>m.time-h.time<=3)
  b.recent.push({time:m.time,name,source,amount})
 }
 function revive(a){
 Object.assign(a,spawn(a),{hp:a.max,recent:[],dead:false,vx:0,vy:0,stun:0,stop:0,flash:0,fear:0,bleed:0,vulnerable:0,skillSlow:0,skillSlowFactor:1,cd:[0,0,0,0],exposed:0,guard:m.time+1.6,goal:null,think:0,patrol:0,casts:a.casts||[0,0,0]})
 }
 for(let a of players){a.tune={...base,...w.balance.heroes[a.hero]};a.max=a.tune.hp;revive(a)}
 m.camps=options.camps?field.camps.map((point,i)=>{
 const def=w.PVP_MONSTERS[point.type??0],image=new w.Image()
 const src=def.images[i%def.images.length];image.src=typeof src==='number'?w.campArt[src]:src
 return {...point,id:90+i,team:2,neutral:true,def,image,ready:0,hp:def.hp,max:def.hp}
 }):[]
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
 if(a.exposed>m.time)return '노출 '+(a.exposed-m.time).toFixed(1)+'초'
 if(players.some(b=>a.team!==b.team&&sees(b,a)))return '발각'
 return green?'수풀 은폐':'고지 시야 +110'
}
m.canSee=(a,b)=>a.team===(b.master||b).team||sees(a,b)||(options.share&&players.some(q=>q.team===a.team&&q!==a&&sees(q,b)))
w.reveal=m.expose
 w.damage=(a,b,n,source='기본 공격')=>{
 if(m.phase!=='playing'||a.dead||b.dead||a.team===b.team||!(n>0))return
 if(b.crystal){
  b.hp=Math.max(0,b.hp-n)
  if(!b.hp){b.dead=true;m.finish();m.winner=a.team;m.reason='수정 파괴'}
  return
 }
 if(b.neutral){
 b.hp=Math.max(0,b.hp-n);b.dead=b.hp<=0
 if(!b.dead&&m.time>=b.ready&&dist(a,b)<=b.def.radius&&a.hp>b.def.damage){const old=a.hp;a.unit.receive(b.def.damage);logHit(a,'중립 몬스터','반격',old-a.hp);b.ready=m.time+b.def.cooldown/30}
 return
 }
 if(b.master){b.hp=Math.max(0,b.hp-n);b.dead=b.hp<=0;return}
 if(m.time<b.guard)return
 // Limit the counter after Wave multipliers, before shields and evasion.
 if(source==='항복 반격')n=Math.min(n,Math.floor(b.max*.45))
 const before=b.hp;b.unit.receive(n)
 logHit(b,a.name,source,before-b.hp)
 if(before>b.hp){m.hit(a.id,b.id);a.total=(a.total||0)+before-b.hp}
 if(b.hp<=0&&m.kill(a.id,b.id)){m.feed=a.name+'  ▸  '+b.name;m.until=m.time+3;b.pets=[]}
 }
 function bot(a,targets){
 let t=targets[0],d=t?dist(a,t):Infinity,reach=Math.min(420,a.range*.77)
 if(!t){
 let flank=a.id%3,way=[flank===1?{x:1300,y:760}:{x:a.team?1500:1100,y:flank?917:603},{x:1300,y:760}]
 t=a.patrol>=2?m.crystals[1-a.team]:way[a.patrol];if(a.patrol<2&&dist(a,t)<40)a.patrol++
 }
 if(m.time>=a.think||!a.goal){a.goal=route(a,t);a.think=m.time+.18}
 let g=clear(a,t)&&d<430?t:a.goal,dx=g.x-a.x,dy=g.y-a.y
 let skill=-1
 if(d<Math.max(reach,160)&&m.time>a.action){skill=[2,0,1].find(i=>a.cd[i]<=0)??-1;a.action=m.time+.46+Math.random()*.4}
 const move=d>reach?1:d<reach*.5&&reach>140?-.6:0
 return {x:dx*move,y:dy*move,fire:d<=a.range+12,skill,dash:d>reach+115&&d<reach+190&&a.cd[3]<=0}
 }
 m.advance=(dt,inputs={},viewer)=>{
 for(let id of m.tick(dt)){let a=players.find(a=>a.id===id);revive(a);a.unit.reset()}
 if(m.phase!=='playing')return
 let all=players.filter(a=>!a.dead).flatMap(a=>[a,...(a.pets||[]).filter(p=>p.hp>0&&p.t>0)])
 all.push(...m.camps.filter(b=>!b.dead))
 for(let a of players){
 if(a.dead||m.phase!=='playing')continue
 for(let k of ['stun','fear','skillSlow','vulnerable','bleed','stop','flash'])a[k]=Math.max(0,a[k]-dt)
 if(a.bleed>0&&(a.bleedTick-=dt)<=0&&a.bleeder){a.bleedTick=1;a.bleeder.unit.bleed(a);if(a.dead)continue}
 let targets=all.filter(b=>(b.master||b).team!==a.team&&!(m.time<b.guard)&&sees(a,b)).sort((b,c)=>dist(a,b)-dist(a,c))
 const objective=m.crystals[1-a.team]
 if(sees(a,objective))targets.push(objective)
 let input=inputs[a.id]||bot(a,targets)
 if(a.fear>0&&targets[0]){let b=targets[0],s=a.charm?-1:1;input={x:(a.x-b.x)*s,y:(a.y-b.y)*s,skill:-1}}
 let dx=a.vx*dt,dy=a.vy*dt
 for(let b of players)if(b!==a&&!b.dead&&dist(a,b)<37){let f=(37-dist(a,b))*dt*6/(dist(a,b)||1);dx+=(a.x-b.x)*f;dy+=(a.y-b.y)*f}
 Object.assign(a,G.move(a,dx,dy,16,field.walls,field));a.vx*=Math.exp(-9*dt);a.vy*=Math.exp(-9*dt)
 a.unit.tick(dt,targets,input,!!viewer&&m.canSee(viewer,a)&&dist(a,viewer)<560)
 }
 }
 for(let a of players)a.action=0
 return m
}
})(window)
