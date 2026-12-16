process.env.PVP_THREADS='1'
require('./sim.cjs')
// Columns: render median, render p95, simulation median, simulation p95 (ms).
const {createCanvas}=require('@napi-rs/canvas')
Object.assign(parent,{window:parent,document:{createElement:()=>createCanvas(2,2)},performance,console,screenEl:canv,g:parent.ctx})
vm.createContext(parent)
for(let file of ['arena','art'])vm.runInContext(read('pvp/'+file+'.js'),parent)
vm.runInContext('let game;function render('+read('pvp/app.js').split('function render(')[1].split('function result(')[0],parent)
;(async()=>{
let units=Array.from({length:6},()=>frame().unit),heroes=units[0].list()
let m=parent.battle(units.map((unit,id)=>{const h=heroes[[0,1,2,3,4,5][id]];return {unit,id,team:+(id>2),name:h.name,hero:h.id,weapon:['glove','staff','hammer','pistol','book','scythe'][id]}}),{duration:65})
parent.m=m;vm.runInContext('game=m',parent)
for(let a of m.players){await a.unit.init(a);a.x=1100+400*a.team;a.y=610+(a.id%3)*150}
m.start()
for(let i=0;i<50;i++)m.advance(1/60,{3:{skill:2,x:0,y:0}})
m.canSee=()=>true
Object.assign(parent,{innerWidth:canv.width,innerHeight:canv.height})
Object.assign(parent.document,{createElement:()=>Object.assign(createCanvas(2,2),{style:{}}),body:{insertBefore(c){c.parentNode=this}},getElementById:()=>canv})


for(let mode of ['all','shared','combat']){
 m.config.share=mode==='shared'
 let times=[],steps=[]
 for(let i=0;i<110;i++){
 let t=performance.now()
 if(mode==='combat')m.advance(1/60)
 let start=performance.now()
 parent.render(m.players[3],1300+Math.sin(i/10)*100,760)
 parent.ctx.getImageData(100,100,1,1)
 if(i>=10){times.push(performance.now()-start);steps.push(start-t)}
 await new Promise(r=>setTimeout(r,Math.max(0,16-performance.now()+t)))
 }
 for(let a of [times,steps])a.sort((x,y)=>x-y)
 console.log(mode,...[times[50],times[95],steps[50],steps[95]].map(n=>n.toFixed(2)))
}
const stats=require('./threads.cjs').stats()
console.log(stats)
if(!stats.received)throw Error('No CPU sprite returned')
})()
