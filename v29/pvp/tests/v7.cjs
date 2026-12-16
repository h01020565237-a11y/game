require('./sim.cjs')
const assert=require('node:assert/strict')
parent.window=parent
vm.runInNewContext(read('pvp/arena.js'),parent)
for(const x of [680,1920]){
 const high={x,y:800},below={x,y:877}
 assert(!parent.canContact(high,below))
 assert(!parent.canContact(below,high))
 assert(parent.canContact(high,{x,y:733}))
 assert(!parent.canContact({x:x-150,y:744},{x:x-150,y:690}))
 assert(!parent.canContact({x:x-95,y:760},{x:x-110,y:760}))
 assert(parent.canContact({x:x-130,y:760},{x:x-136,y:758}))
}
;(async()=>{
 const fighter=frame(),gunner=frame()
 const m=parent.battle(Array.from({length:6},(_,id)=>({id,team:+(id>2),hero:id===0?'donggi':'giseop',weapon:id===0?'glove':'pistol'})),{camps:false})
 const a=m.players[0],b=m.players[3]
 for(const [p,w] of [[a,fighter],[b,gunner]]){p.unit=w.unit;await p.unit.init(p)}
 m.start();m.time=3
 assert(a.melee&&!b.melee)
 const tick=(p,t,x=0,y=0,skill=-1)=>p.unit.tick(1/60,[t],{x,y,skill},false)
 const punch=()=>vm.runInContext("aimX=1;aimY=0;strike(0)",fighter)
 Object.assign(a,{x:770,y:760});Object.assign(b,{x:815,y:760})
 assert(m.canSee(a,b))
 tick(a,b);punch();assert.equal(b.hp,b.max)
 vm.runInContext("skillHit(targs[0],555,{s:{name:'권폭풍'}},{stun:2})",fighter)
 assert.equal(b.stun,0);assert.equal(b.hp,b.max)
 Object.assign(a,{x:690,y:760});Object.assign(b,{x:735,y:760})
 tick(a,b);punch();assert(b.hp<b.max)
 const dealt=b.max-b.hp
 Object.assign(b,{x:815,y:760});Object.assign(a,{x:770,y:760})
 tick(b,a)
 vm.runInContext('aimX=-1;aimY=0;strike(0)',gunner)
 for(let i=0;i<8;i++)tick(b,a)
 assert(a.hp<a.max,'Ranged attacks can still cross heights')
 b.stop=b.stun=0
 assert.equal(vm.runInContext('tune.attack',fighter),1.10)
 Object.assign(b,{stop:0,stun:0,x:1200,y:760});Object.assign(a,{x:1050,y:760})
 tick(b,a,1,0,0);assert(b.retreating)
 const speed=()=>vm.runInContext('tune.speed',gunner)
 assert.equal(speed(),b.tune.speed*.6)
 tick(b,a,0,1);assert.equal(speed(),b.tune.speed)
 tick(b,a,-1,0);assert.equal(speed(),b.tune.speed)
 for(let i=0;i<42;i++)tick(b,a,1,0)
 assert(!b.retreating);assert.equal(speed(),b.tune.speed)
 console.log('PASS hill contact, blocked skill stun, same-floor hit',dealt,'and retreat, strafe, pursuit and recovery')
})()
