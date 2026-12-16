process.env.PVP_THREADS='1'
require('./sim.cjs')
const assert=require('node:assert/strict')
const ctx={window:{}}
const app=read('pvp/app.js')
vm.runInNewContext(app.slice(app.indexOf('let slots=2'),app.indexOf('function start()'))+';window.loop=()=>{paintFrame++;slots=2}',ctx)
const counts=Array(6).fill(0)
for(let frame=0;frame<60;frame++){
 ctx.window.loop()
 for(let i=0;i<6;i++)if(ctx.window.pvpBudget(i))counts[i]++
}
assert.deepEqual(counts,[20,20,20,20,20,20])
;(async()=>{
 const w=frame(),hero={hero:'giseop',weapon:'pistol',x:300,y:240,hp:2900,tune:{speed:1,cooldown:1,attackSpeed:1},casts:[0,0,0]}
 await w.unit.init(hero)
 const sprite=()=>w.QAActor.sprite('pistol_run',2,1)
 const before=sprite()
 for(let i=0;i<200&&sprite()===before;i++)await new Promise(r=>setTimeout(r,10))
 const after=sprite()
 assert.notEqual(before,after)
 process.env.PVP_THREADS='0'
 const control=frame()
 await control.unit.init({...hero})
 const expected=control.QAActor.sprite('pistol_run',2,1)
 assert(after.data().equals(expected.data()))
 assert(after.data().some(v=>v))
 console.log('PASS original sprite pixels and WebGL queue fairness')
})()
