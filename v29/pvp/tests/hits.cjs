require('./sim.cjs')
const assert=require('node:assert/strict'),{createCanvas}=require('@napi-rs/canvas')
Object.assign(parent,{window:parent,document:{createElement:()=>createCanvas(2,2)},performance,console,screenEl:canv,g:parent.ctx})
vm.createContext(parent)
for(const f of ['arena','art'])vm.runInContext(read('pvp/'+f+'.js'),parent)
vm.runInContext('let game;function render('+read('pvp/app.js').split('function render(')[1].split('function result(')[0],parent)
const roster=Array.from({length:6},(_,id)=>({id,team:+(id>2),hero:id?'giseop':'donggi',name:id?'기섭':'동기',weapon:id?'pistol':'glove',human:true}))
let m=parent.battle(roster,{camps:false})
parent.m=m;vm.runInContext('game=m',parent)
const [a,,,b]=m.players
for(const actor of m.players)if(actor!==a&&actor!==b){actor.dead=true;actor.respawnAt=500}
m.start()
b.unit={receive(n){b.hp=Math.max(0,b.hp-n)}}
parent.damage(a,b,500)
assert.equal(m.flash(b),0)
m.time=2
b.unit.receive=()=>{}
parent.damage(a,b,500)
assert.equal(m.flash(b),0)
b.unit.receive=n=>b.hp-=n
parent.damage(a,b,500)
assert.equal(m.flash(b),1)
assert.equal(m.whiteHP(b),b.max)
m.time=2.1
assert.equal(m.whiteHP(b),b.max)
m.time=2.3
assert.equal(Math.round(m.whiteHP(b)),b.max-170)
parent.damage(a,b,100)
assert.equal(Math.round(m.whiteHP(b)),b.max-170)
m.time=3.2
assert.equal(m.whiteHP(b),b.hp)
b.hp=b.max;b.impact=null
console.error('PASS spawn shield, no-damage, hold, drain, combo')
;(async()=>{
 for(const p of [a,b]){
  p.unit=frame().unit
  await p.unit.init(p)
  p.x=p===a?1255:1322;p.y=760
 }
 const idle={x:0,y:0,skill:-1}
 const render=()=>parent.render(a,1300,744)
 if(process.argv.includes('--clip')){
  for(let i=0;i<300;i++){
   const dx=b.x-a.x
   const input={...idle,x:dx>76?1:0,fire:i>=26&&i<205,skill:i===118?0:-1}
   m.advance(1/60,{0:input,3:idle},a)
   if(i%2)continue
   render()
   if(i%30===0)console.error(i,a.x,b.x,b.hp,m.whiteHP(b))
   if(!process.stdout.write(canv.data()))await new Promise(r=>process.stdout.once('drain',r))
  }
  // A controlled final exchange. Reset positions and give the defender 90 HP.
  b.hp=90;b.impact=null;a.x=1255;b.x=1322
  a.unit.reset();b.unit.reset()
  const fire=()=>parent.damage(a,b,120)
  for(let i=0;i<190;i++){
   const d=i===20?{...idle,x:-1,dash:true}:idle
   const toward=Math.sign(b.x-a.x)
   const act={...idle,x:i>40&&!b.dead&&Math.abs(b.x-a.x)>65?toward:0,fire:i>=72&&!b.dead}
   m.advance(1/60,{0:act,3:d},a)
   if(i===25){fire();assert.equal(b.hp,90);assert(!m.flash(b))}
   if(i%2)continue
   render()
   if(!process.stdout.write(canv.data()))await new Promise(r=>process.stdout.once('drain',r))
   if(b.dead&&m.time-b.impact.time>.60)break
  }
  assert(b.dead)
  return
 }
 m.advance(1/60,{0:idle,3:idle},a)
 render()
 const pixels=()=>parent.ctx.getImageData(613,292,51,58).data
 const original=pixels()
 parent.damage(a,b,1300)
 render()
 const hit=pixels()
 let bright=0
 for(let i=0;i<hit.length;i+=4)if(hit[i+2]>210&&original[i+2]<150)bright++
 assert(bright>120,'character flash')
 const {x,y,z}=parent.view
 const strip=parent.ctx.getImageData(Math.round(x+(b.x+44)*z),Math.round(y+(b.y-101+5)*z),4,2).data
 assert(strip.some((v,i)=>i%4===0&&v>248&&strip[i+1]>245&&strip[i+2]>240),'white HP pixels')
 m.time+=2;render();assert.equal(m.flash(b),0);assert.equal(m.whiteHP(b),b.hp)
 parent.damage(a,b,5000);assert(b.dead);render()
 m.time+=.31;render()
 console.error('PASS flash pixels, white HP pixels, lethal hit and end of flash')
})()
