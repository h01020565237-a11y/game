require('./sim.cjs')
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
let times=[]
for(let i=0;i<130;i++){
 const start=performance.now()
 parent.render(m.players[3],1300+Math.sin(i/10)*100,760)
 parent.ctx.getImageData(100,100,1,1)
 if(i>=10)times.push(performance.now()-start)
}
times.sort((a,b)=>a-b);console.log('120 frames camera pan ms median',times[60],'p95',times[114])
})()
