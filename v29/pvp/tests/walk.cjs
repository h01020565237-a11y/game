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
for(const a of m.players)await a.unit.init(a)
const a=m.players[0];a.y=760;a.x=400
m.start()
const map=createCanvas(2600,1520)
parent.paintFloor(map.getContext('2d'))
const pic=await require('@napi-rs/canvas').loadImage(map.toBuffer('image/png'))
parent.paintFloor=g=>g.drawImage(pic,0,0)
const idle=Object.fromEntries(m.players.map(b=>[b.id,{x:0,y:0,skill:-1}]))
let cx=a.x,cy=a.y
for(let i=0;i<360;i++){
 parent.performance={now:()=>i*1000/60}
 idle[0]={x:a.x<1100?1:0,y:a.x>=1100&&a.y>611?-1:0,skill:-1}
 m.advance(1/60,idle,a)
 cx+=(a.x-cx)*.18;cy+=(a.y-cy)*.18
 if(i%3===0){
 parent.render(a,cx,cy)
 if(i%60===0)console.error(i,a.x,a.y,parent.heightAt(a.x,a.y))
 if(!process.stdout.write(canv.data()))await new Promise(r=>process.stdout.once('drain',r))
 }
}
})()
