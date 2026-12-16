require('./sim.cjs')
const assert=require('node:assert/strict')
Object.assign(parent,{window:parent,Image:class{}})
for(const name of ['monsters','arena'])vm.runInNewContext(read('pvp/'+name+'.js'),parent)
const G=parent.PvPGeometry,F=parent.field
for(const x of [680,1920]){
 const move=(u,y,dx,dy)=>G.move({x:x+u,y},dx,dy,16,F.solid,F)
 assert(move(0,630,0,220).y<680)
 assert(move(0,760,0,-200).y>690)
 for(const side of [-1,1]){
  assert(move(side*75,900,0,-230).y>840)
  assert(move(side*75,760,0,200).y<824)
  assert(move(side*165,645,0,195).y<713)
  assert(move(side*165,880,0,-178).y>807)
  assert(Math.abs(move(side*247,760,-side*247,0).x-x)<1)
  assert(Math.abs(move(0,760,side*247,0).x-x)>240)
 }
 assert(move(0,925,0,-165).y<761)
 assert(move(0,760,0,165).y>920)
}
const ids=Object.keys(parent.HeroStats.byHero)
assert.equal(ids.length,13)
const roster=Array.from({length:6},(_,id)=>({id,team:+(id>2),hero:id===0?'yungon':'jeongyong',name:'hero'+id,unit:{tick(){},reset(){},receive(n,def){this.a.hp=Math.max(0,this.a.hp-n*(1-def))}}}))
let ns=[]
const m=parent.battle(roster,{random:()=>ns.shift()})
for(const p of m.players)p.unit.a=p
m.start();m.time=2
const [a,b,,enemy]=m.players
a.x=250;a.y=760;b.x=1200;b.y=760;enemy.x=1300;enemy.y=760
assert(!m.canSee(a,enemy));assert(m.onMap(a,enemy));enemy.hidden=true;assert(!m.onMap(a,enemy));enemy.hidden=false
assert.equal(m.camps.length,6)
const kill=(i,...rolls)=>{ns=rolls;parent.damage(a,m.camps[i],5000);assert(m.camps[i].dead)}
a.hp=100;kill(0,.35);assert.equal(a.hp,658);kill(1,.2);assert.equal(m.status(a),'몬스터 처치 · 효과 없음')
kill(2,.5,.1);kill(3,.55,.4);kill(4,.60,.9);kill(5,.99,.9)
assert.equal(m.modifiers(a).attack,1.12);assert.equal(m.modifiers(a).defense,.08);assert.equal(m.modifiers(a).speed,1.12)
parent.damage(a,enemy,100);assert.equal(m.modifiers(enemy).speed,.88)
m.time+=6;assert.equal(m.modifiers(enemy).speed,1)
m.time+=9;assert.equal(m.modifiers(a).attack,1)
m.time+=10;m.advance(1/60);assert(m.camps.every(c=>!c.dead&&c.hp===c.max))
assert.equal(m.score[0],0)
a.hp=0;m.advance(1/60);assert(a.dead);assert.equal(a.deaths,1)
console.log('PASS 3 hill gates, minimap, rewards, debuff, expiry, respawn and 0 HP')
;(async()=>{
 const one=frame(),two=frame()
 const match=parent.battle(roster,{camps:false})
 const p=match.players[0],q=match.players[3]
 for(const [w,v] of [[one,p],[two,q]]){
  v.weapon='fist';v.unit=w.unit
  await v.unit.init(v)
  v.x=1190+v.team*40;v.y=760
 }
 match.start();match.time=4
 p.hp=10;one.unit.syncHealth()
 for(let i=0;i<40;i++)one.unit.tick(1/60,[],{x:0,y:0,skill:i===0?1:-1},false)
 assert(p.hp>10);console.log('Yungon E HP 10 ->',p.hp)
 p.hp=10;one.unit.syncHealth()
 two.unit.tick(1/60,[p],{x:0,y:0,skill:-1},false)
 vm.runInContext("skillHit(targs[0],100,{actor:'jeongyong',s:{name:'QA',color:'#fff'}},{})",two)
 assert(p.dead);assert.equal(p.hp,0);assert.equal(q.kills,1)
 console.log('PASS lethal hit through defense and Yungon healing')
})()
